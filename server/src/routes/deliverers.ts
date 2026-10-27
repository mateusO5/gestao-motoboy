import { randomUUID } from 'node:crypto'

import type { FastifyInstance } from 'fastify'
import type { Pool, PoolConnection, RowDataPacket } from 'mysql2/promise'

import { DAILY_ALLOWANCE_CENTS } from '../../../shared/routes.js'
import { getBusinessDate } from '../domain/periods.js'
import { AppError, notFound, validationError } from '../errors.js'
import type { AppConfig } from '../config.js'

const idParamsSchema = {
  params: {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'string', minLength: 1, maxLength: 80 } },
  },
} as const

const delivererBodySchema = {
  body: {
    type: 'object',
    additionalProperties: false,
    required: ['name'],
    properties: { name: { type: 'string', minLength: 1, maxLength: 120 } },
  },
} as const

const patchDelivererBodySchema = {
  body: {
    type: 'object',
    additionalProperties: false,
    minProperties: 1,
    properties: {
      name: { type: 'string', minLength: 1, maxLength: 120 },
      active: { type: 'boolean' },
    },
  },
} as const

const draftBodySchema = {
  body: {
    type: 'object',
    additionalProperties: false,
    required: ['routeIds'],
    properties: {
      routeIds: { type: 'array', maxItems: 35, items: { type: 'string', minLength: 1, maxLength: 80 } },
    },
  },
} as const

type IdParams = { id: string }
type DelivererBody = { name: string }
type PatchDelivererBody = { name?: string; active?: boolean }
type DraftBody = { routeIds: string[] }

interface Deliverer extends RowDataPacket {
  id: string
  name: string
  active: boolean | number
}

interface IdRow extends RowDataPacket {
  id: string
}

interface DraftRow extends RowDataPacket {
  route_ids: string | string[]
}

interface RouteRow extends RowDataPacket {
  id: string
  name: string
  value_cents: number | string
}

async function findDeliverer(
  connection: Pool | PoolConnection,
  id: string,
  activeOnly = false,
  forUpdate = false,
) {
  const [rows] = await connection.execute<Deliverer[]>(
    `SELECT id, name, active
     FROM deliverers
     WHERE id = ? ${activeOnly ? 'AND active = TRUE' : ''}
     LIMIT 1 ${forUpdate ? 'FOR UPDATE' : ''}`,
    [id],
  )
  const deliverer = rows[0]
  return deliverer ? { ...deliverer, active: Boolean(deliverer.active) } : undefined
}

async function validateRouteIds(connection: Pool | PoolConnection, routeIds: string[]) {
  if (new Set(routeIds).size !== routeIds.length) {
    throw validationError('A lista de rotas contém valores duplicados.')
  }
  if (routeIds.length === 0) {
    return
  }

  const placeholders = routeIds.map(() => '?').join(', ')
  const [rows] = await connection.execute<IdRow[]>(
    `SELECT id FROM routes WHERE active = TRUE AND id IN (${placeholders})`,
    routeIds,
  )
  if (rows.length !== routeIds.length) {
    throw validationError('Uma ou mais rotas são inexistentes ou estão inativas.')
  }
}

export async function registerDelivererRoutes(
  fastify: FastifyInstance,
  pool: Pool,
  config: Pick<AppConfig, 'businessTimeZone'>,
) {
  fastify.get<{ Querystring: { includeInactive?: boolean } }>(
    '/deliverers',
    {
      schema: {
        querystring: {
          type: 'object',
          additionalProperties: false,
          properties: { includeInactive: { type: 'boolean' } },
        },
      },
      preHandler: fastify.authenticate,
    },
    async (request) => {
      const includeInactive = request.query.includeInactive === true
      const [rows] = await pool.query<Deliverer[]>(
        `SELECT id, name, active FROM deliverers ${includeInactive ? '' : 'WHERE active = TRUE'} ORDER BY name`,
      )
      return { deliverers: rows.map((deliverer) => ({ ...deliverer, active: Boolean(deliverer.active) })) }
    },
  )

  fastify.post<{ Body: DelivererBody }>(
    '/deliverers',
    { schema: delivererBodySchema, preHandler: fastify.authenticate },
    async (request, reply) => {
      const name = request.body.name.trim()
      if (!name) {
        throw validationError('O nome do entregador não pode ficar vazio.')
      }

      const now = new Date()
      const id = randomUUID()
      try {
        await pool.execute(
          `INSERT INTO deliverers (id, name, active, created_at, updated_at)
           VALUES (?, ?, TRUE, ?, ?)`,
          [id, name, now, now],
        )
      } catch (error) {
        if (isDuplicateEntryError(error)) {
          throw new AppError(409, 'DELIVERER_NAME_CONFLICT', 'Já existe um entregador com esse nome.')
        }
        throw error
      }

      return reply.code(201).send({ deliverer: { id, name, active: true } })
    },
  )

  fastify.patch<{ Params: IdParams; Body: PatchDelivererBody }>(
    '/deliverers/:id',
    { schema: { ...idParamsSchema, ...patchDelivererBodySchema }, preHandler: fastify.authenticate },
    async (request) => {
      const existing = await findDeliverer(pool, request.params.id)
      if (!existing) {
        throw notFound('O entregador não foi encontrado.')
      }

      const name = request.body.name?.trim()
      if (request.body.name !== undefined && !name) {
        throw validationError('O nome do entregador não pode ficar vazio.')
      }

      try {
        await pool.execute(
          `UPDATE deliverers
           SET name = ?, active = ?, updated_at = UTC_TIMESTAMP(3)
           WHERE id = ?`,
          [name ?? existing.name, request.body.active ?? existing.active, existing.id],
        )
      } catch (error) {
        if (isDuplicateEntryError(error)) {
          throw new AppError(409, 'DELIVERER_NAME_CONFLICT', 'Já existe um entregador com esse nome.')
        }
        throw error
      }

      return {
        deliverer: {
          id: existing.id,
          name: name ?? existing.name,
          active: request.body.active ?? existing.active,
        },
      }
    },
  )

  fastify.get<{ Params: IdParams }>(
    '/deliverers/:id/draft',
    { schema: idParamsSchema, preHandler: fastify.authenticate },
    async (request) => {
      const deliverer = await findDeliverer(pool, request.params.id, true)
      if (!deliverer) {
        throw notFound('O entregador ativo não foi encontrado.')
      }

      const [rows] = await pool.execute<DraftRow[]>(
        'SELECT route_ids FROM deliverer_drafts WHERE deliverer_id = ?',
        [deliverer.id],
      )
      const routeIds = rows[0]?.route_ids
      const parsedRouteIds: unknown = typeof routeIds === 'string' ? JSON.parse(routeIds) : routeIds ?? []
      if (!Array.isArray(parsedRouteIds) || !parsedRouteIds.every((routeId) => typeof routeId === 'string')) {
        throw new Error('Stored deliverer draft contains invalid route identifiers.')
      }
      return { routeIds: parsedRouteIds }
    },
  )

  fastify.put<{ Params: IdParams; Body: DraftBody }>(
    '/deliverers/:id/draft',
    { schema: { ...idParamsSchema, ...draftBodySchema }, preHandler: fastify.authenticate },
    async (request) => {
      const deliverer = await findDeliverer(pool, request.params.id, true)
      if (!deliverer) {
        throw notFound('O entregador ativo não foi encontrado.')
      }
      await validateRouteIds(pool, request.body.routeIds)
      const serializedRoutes = JSON.stringify(request.body.routeIds)
      await pool.execute(
        `INSERT INTO deliverer_drafts (deliverer_id, route_ids, updated_at)
         VALUES (?, ?, UTC_TIMESTAMP(3))
         ON DUPLICATE KEY UPDATE route_ids = VALUES(route_ids), updated_at = UTC_TIMESTAMP(3)`,
        [deliverer.id, serializedRoutes],
      )
      return { routeIds: request.body.routeIds }
    },
  )

  fastify.post<{ Params: IdParams; Body: DraftBody }>(
    '/deliverers/:id/trips',
    { schema: { ...idParamsSchema, ...draftBodySchema }, preHandler: fastify.authenticate },
    async (request, reply) => {
      if (request.body.routeIds.length === 0) {
        throw validationError('Uma saída deve conter ao menos uma rota.')
      }
      if (new Set(request.body.routeIds).size !== request.body.routeIds.length) {
        throw validationError('A lista de rotas contém valores duplicados.')
      }

      const connection = await pool.getConnection()
      const registeredAt = new Date()
      const tripId = randomUUID()
      let transactionStarted = false

      try {
        await connection.beginTransaction()
        transactionStarted = true
        const deliverer = await findDeliverer(connection, request.params.id, true, true)
        if (!deliverer) {
          throw notFound('O entregador ativo não foi encontrado.')
        }

        const placeholders = request.body.routeIds.map(() => '?').join(', ')
        const [routes] = await connection.execute<RouteRow[]>(
          `SELECT id, name, value_cents
           FROM routes
           WHERE active = TRUE AND id IN (${placeholders})`,
          request.body.routeIds,
        )
        if (routes.length !== request.body.routeIds.length) {
          throw validationError('Uma ou mais rotas são inexistentes ou estão inativas.')
        }
        const routesById = new Map(routes.map((route) => [route.id, route]))
        const orderedRoutes = request.body.routeIds.map((routeId) => {
          const route = routesById.get(routeId)
          if (!route) {
            throw validationError('Uma ou mais rotas são inexistentes ou estão inativas.')
          }
          return route
        })
        const valueCents = orderedRoutes.reduce((sum, route) => sum + Number(route.value_cents), 0)
        const timestamp = registeredAt
        const businessDate = getBusinessDate(registeredAt, config.businessTimeZone)

        await connection.execute(
          'INSERT INTO trips (id, deliverer_id, registered_at, created_at) VALUES (?, ?, ?, ?)',
          [tripId, deliverer.id, timestamp, timestamp],
        )

        for (const route of orderedRoutes) {
          await connection.execute(
            `INSERT INTO trip_routes
              (id, trip_id, route_id, route_name, value_cents, created_at)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [randomUUID(), tripId, route.id, route.name, route.value_cents, timestamp],
          )
        }

        let allowanceApplied = true
        try {
          await connection.execute(
            `INSERT INTO daily_allowances
              (id, deliverer_id, business_date, value_cents, created_at)
             VALUES (?, ?, ?, ?, ?)`,
            [randomUUID(), deliverer.id, businessDate, DAILY_ALLOWANCE_CENTS, timestamp],
          )
        } catch (error) {
          // A diária já existe para esta data; o erro de chave única não desfaz a transação.
          if (!isDuplicateEntryError(error)) {
            throw error
          }
          allowanceApplied = false
        }
        await connection.execute('DELETE FROM deliverer_drafts WHERE deliverer_id = ?', [deliverer.id])
        await connection.commit()
        transactionStarted = false

        return reply.code(201).send({
          trip: {
            id: tripId,
            delivererId: deliverer.id,
            registeredAt: registeredAt.toISOString(),
            routes: orderedRoutes.map((route) => ({
              id: route.id,
              name: route.name,
              valueCents: Number(route.value_cents),
            })),
            valueCents,
            allowanceApplied,
          },
        })
      } catch (error) {
        if (transactionStarted) {
          await connection.rollback()
        }
        throw error
      } finally {
        connection.release()
      }
    },
  )
}

function isDuplicateEntryError(error: unknown): error is { code: 'ER_DUP_ENTRY' } {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ER_DUP_ENTRY'
}
