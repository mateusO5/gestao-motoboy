import { randomUUID } from 'node:crypto'

import type { FastifyInstance } from 'fastify'
import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise'

import { DEFAULT_ALLOWANCE_CENTS } from '../../../shared/routes.js'
import { getBusinessDate, getDateRange, InvalidDateRangeError } from '../domain/periods.js'
import { getShiftTimestamp, resolveReportShift, type WorkShift } from '../domain/shifts.js'
import { AppError, notFound, validationError } from '../errors.js'
import type { AppConfig } from '../config.js'

const idParamsSchema = {
  params: {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'string', minLength: 1, maxLength: 80 } },
  },
} as const

const allowanceCentsSchema = { type: 'integer', minimum: 0, maximum: 1000000 } as const

const allowanceBodySchema = {
  body: {
    type: 'object',
    additionalProperties: false,
    required: ['valueCents', 'shift'],
    properties: {
      valueCents: allowanceCentsSchema,
      shift: { type: 'string', enum: ['afternoon', 'night'] },
    },
  },
} as const

const allowanceQuerySchema = {
  querystring: {
    type: 'object',
    additionalProperties: false,
    required: ['shift'],
    properties: { shift: { type: 'string', enum: ['afternoon', 'night'] } },
  },
} as const

const delivererBodySchema = {
  body: {
    type: 'object',
    additionalProperties: false,
    required: ['name'],
    properties: {
      name: { type: 'string', minLength: 1, maxLength: 120 },
      dailyAllowanceCents: allowanceCentsSchema,
    },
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
      dailyAllowanceCents: allowanceCentsSchema,
    },
  },
} as const

const draftBodySchema = {
  body: {
    type: 'object',
    additionalProperties: false,
    required: ['routeIds'],
    properties: {
      routeIds: { type: 'array', maxItems: 200, items: { type: 'string', minLength: 1, maxLength: 80 } },
    },
  },
} as const

const tripBodySchema = {
  body: {
    type: 'object',
    additionalProperties: false,
    required: ['routeIds', 'shift'],
    properties: {
      routeIds: { type: 'array', maxItems: 200, items: { type: 'string', minLength: 1, maxLength: 80 } },
      shift: { type: 'string', enum: ['afternoon', 'night'] },
      earlyEntry: { type: 'boolean' },
      date: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
    },
  },
} as const

type IdParams = { id: string }
type DelivererBody = { name: string; dailyAllowanceCents?: number }
type PatchDelivererBody = { name?: string; active?: boolean; dailyAllowanceCents?: number }
type AllowanceBody = { valueCents: number; shift: WorkShift }
type DraftBody = { routeIds: string[] }
type TripBody = { routeIds: string[]; shift: WorkShift; earlyEntry?: boolean; date?: string }

interface Deliverer extends RowDataPacket {
  id: string
  name: string
  active: boolean | number
  daily_allowance_cents: number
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

interface LegacyAllowanceRow extends RowDataPacket {
  id: string
  created_at: string
  value_cents: number | string
}

async function findDeliverer(
  connection: Pool | PoolConnection,
  id: string,
  activeOnly = false,
  forUpdate = false,
) {
  const [rows] = await connection.execute<Deliverer[]>(
    `SELECT id, name, active, daily_allowance_cents
     FROM deliverers
     WHERE id = ? ${activeOnly ? 'AND active = TRUE' : ''}
     LIMIT 1 ${forUpdate ? 'FOR UPDATE' : ''}`,
    [id],
  )
  const deliverer = rows[0]
  return deliverer ? { ...deliverer, active: Boolean(deliverer.active) } : undefined
}

function toDelivererResponse(
  deliverer: Pick<Deliverer, 'id' | 'name' | 'daily_allowance_cents'> & { active: boolean | number },
) {
  return {
    id: deliverer.id,
    name: deliverer.name,
    active: Boolean(deliverer.active),
    dailyAllowanceCents: Number(deliverer.daily_allowance_cents),
  }
}

interface ValueRow extends RowDataPacket {
  value_cents: number | string | null
}

// Diária do dia: valor já gravado, senão ajuste manual, senão o padrão do entregador.
async function getAllowanceCents(
  connection: Pool | PoolConnection,
  deliverer: Pick<Deliverer, 'id' | 'daily_allowance_cents'>,
  businessDate: string,
  shift: WorkShift,
  timeZone: string,
) {
  const [legacyRows] = await connection.execute<LegacyAllowanceRow[]>(
    `SELECT id, created_at, value_cents FROM daily_allowances
     WHERE deliverer_id = ? AND business_date = ? AND shift = 'legacy'
     LIMIT 1`,
    [deliverer.id, businessDate],
  )
  const legacyAllowance = legacyRows.find((row) =>
    resolveReportShift(
      'legacy',
      new Date(`${String(row.created_at).replace(' ', 'T')}Z`),
      timeZone,
    ) === shift,
  )
  if (legacyAllowance) return Number(legacyAllowance.value_cents)

  const [rows] = await connection.execute<ValueRow[]>(
    `SELECT COALESCE(
       (SELECT value_cents FROM daily_allowances
        WHERE deliverer_id = ? AND business_date = ? AND shift = ?),
       (SELECT value_cents FROM daily_allowance_overrides
        WHERE deliverer_id = ? AND business_date = ? AND shift = ?),
       (SELECT value_cents FROM daily_allowance_overrides
        WHERE deliverer_id = ? AND business_date = ? AND shift = 'legacy')
     ) AS value_cents`,
    [deliverer.id, businessDate, shift, deliverer.id, businessDate, shift, deliverer.id, businessDate],
  )
  const value = rows[0]?.value_cents
  return value === null || value === undefined ? Number(deliverer.daily_allowance_cents) : Number(value)
}

async function validateRouteIds(connection: Pool | PoolConnection, routeIds: string[]) {
  if (routeIds.length === 0) {
    return
  }

  // Uma rota pode se repetir na lista: cada repetição é um pedido adicional.
  const uniqueIds = [...new Set(routeIds)]
  const placeholders = uniqueIds.map(() => '?').join(', ')
  const [rows] = await connection.execute<IdRow[]>(
    `SELECT id FROM routes WHERE active = TRUE AND id IN (${placeholders})`,
    uniqueIds,
  )
  if (rows.length !== uniqueIds.length) {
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
        `SELECT id, name, active, daily_allowance_cents FROM deliverers ${includeInactive ? '' : 'WHERE active = TRUE'} ORDER BY name`,
      )
      return { deliverers: rows.map(toDelivererResponse) }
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
      const allowanceCents = request.body.dailyAllowanceCents ?? DEFAULT_ALLOWANCE_CENTS
      try {
        await pool.execute(
          `INSERT INTO deliverers (id, name, active, daily_allowance_cents, created_at, updated_at)
           VALUES (?, ?, TRUE, ?, ?, ?)`,
          [id, name, allowanceCents, now, now],
        )
      } catch (error) {
        if (isDuplicateEntryError(error)) {
          throw new AppError(409, 'DELIVERER_NAME_CONFLICT', 'Já existe um entregador com esse nome.')
        }
        throw error
      }

      return reply.code(201).send({
        deliverer: { id, name, active: true, dailyAllowanceCents: allowanceCents },
      })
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
           SET name = ?, active = ?, daily_allowance_cents = ?, updated_at = UTC_TIMESTAMP(3)
           WHERE id = ?`,
          [
            name ?? existing.name,
            request.body.active ?? existing.active,
            request.body.dailyAllowanceCents ?? existing.daily_allowance_cents,
            existing.id,
          ],
        )
      } catch (error) {
        if (isDuplicateEntryError(error)) {
          throw new AppError(409, 'DELIVERER_NAME_CONFLICT', 'Já existe um entregador com esse nome.')
        }
        throw error
      }

      return {
        deliverer: toDelivererResponse({
          id: existing.id,
          name: name ?? existing.name,
          active: request.body.active ?? existing.active,
          daily_allowance_cents: request.body.dailyAllowanceCents ?? existing.daily_allowance_cents,
        }),
      }
    },
  )

  fastify.get<{ Params: IdParams; Querystring: { shift: WorkShift } }>(
    '/deliverers/:id/allowance',
    { schema: { ...idParamsSchema, ...allowanceQuerySchema }, preHandler: fastify.authenticate },
    async (request) => {
      const deliverer = await findDeliverer(pool, request.params.id, true)
      if (!deliverer) {
        throw notFound('O entregador ativo não foi encontrado.')
      }
      const businessDate = getBusinessDate(new Date(), config.businessTimeZone)
      return {
        date: businessDate,
        shift: request.query.shift,
        valueCents: await getAllowanceCents(pool, deliverer, businessDate, request.query.shift, config.businessTimeZone),
      }
    },
  )

  fastify.put<{ Params: IdParams; Body: AllowanceBody }>(
    '/deliverers/:id/allowance',
    { schema: { ...idParamsSchema, ...allowanceBodySchema }, preHandler: fastify.authenticate },
    async (request) => {
      const businessDate = getBusinessDate(new Date(), config.businessTimeZone)
      const { valueCents, shift } = request.body
      const connection = await pool.getConnection()
      try {
        await connection.beginTransaction()
        const deliverer = await findDeliverer(connection, request.params.id, true, true)
        if (!deliverer) {
          throw notFound('O entregador ativo não foi encontrado.')
        }
        await connection.execute(
          `INSERT INTO daily_allowance_overrides (deliverer_id, business_date, shift, value_cents, updated_at)
           VALUES (?, ?, ?, ?, UTC_TIMESTAMP(3))
           ON DUPLICATE KEY UPDATE value_cents = VALUES(value_cents), updated_at = UTC_TIMESTAMP(3)`,
          [deliverer.id, businessDate, shift, valueCents],
        )
        await connection.execute<ResultSetHeader>(
          `UPDATE daily_allowances SET value_cents = ?
           WHERE deliverer_id = ? AND business_date = ? AND shift = ?`,
          [valueCents, deliverer.id, businessDate, shift],
        )
        await connection.commit()
        return { date: businessDate, shift, valueCents }
      } catch (error) {
        await connection.rollback()
        throw error
      } finally {
        connection.release()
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

  fastify.post<{ Params: IdParams; Body: TripBody }>(
    '/deliverers/:id/trips',
    { schema: { ...idParamsSchema, ...tripBodySchema }, preHandler: fastify.authenticate },
    async (request, reply) => {
      if (request.body.routeIds.length === 0) {
        throw validationError('Uma saída deve conter ao menos uma rota.')
      }
      if (request.body.earlyEntry && request.body.shift !== 'night') {
        throw validationError('A entrada antecipada só pode ser aplicada ao turno da noite.')
      }

      let registeredAt = new Date()
      if (request.body.date) {
        try {
          getDateRange('day', request.body.date, config.businessTimeZone)
        } catch (error) {
          if (error instanceof InvalidDateRangeError) {
            throw validationError('A data informada não é uma data válida.')
          }
          throw error
        }
        registeredAt = new Date(getShiftTimestamp(
          request.body.date,
          request.body.shift,
          request.body.earlyEntry ?? false,
          config.businessTimeZone,
        ))
      }
      const connection = await pool.getConnection()
      const tripId = randomUUID()
      let transactionStarted = false

      try {
        await connection.beginTransaction()
        transactionStarted = true
        const deliverer = await findDeliverer(connection, request.params.id, true, true)
        if (!deliverer) {
          throw notFound('O entregador ativo não foi encontrado.')
        }

        // Uma rota repetida na lista representa vários pedidos para o mesmo bairro.
        const uniqueRouteIds = [...new Set(request.body.routeIds)]
        const placeholders = uniqueRouteIds.map(() => '?').join(', ')
        const [routes] = await connection.execute<RouteRow[]>(
          `SELECT id, name, value_cents
           FROM routes
           WHERE active = TRUE AND id IN (${placeholders})`,
          uniqueRouteIds,
        )
        if (routes.length !== uniqueRouteIds.length) {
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
          'INSERT INTO trips (id, deliverer_id, registered_at, shift, created_at) VALUES (?, ?, ?, ?, ?)',
          [tripId, deliverer.id, timestamp, request.body.shift, timestamp],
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
        const allowanceCents = await getAllowanceCents(
          connection,
          deliverer,
          businessDate,
          request.body.shift,
          config.businessTimeZone,
        )
        let earlyEntryBonusApplied = request.body.earlyEntry ?? false
        const [legacyRows] = await connection.execute<LegacyAllowanceRow[]>(
          `SELECT id, created_at FROM daily_allowances
           WHERE deliverer_id = ? AND business_date = ? AND shift = 'legacy'
           LIMIT 1 FOR UPDATE`,
          [deliverer.id, businessDate],
        )
        const legacyAllowance = legacyRows.find((row) =>
          resolveReportShift(
            'legacy',
            new Date(`${String(row.created_at).replace(' ', 'T')}Z`),
            config.businessTimeZone,
          ) === request.body.shift,
        )
        if (legacyAllowance) {
          allowanceApplied = false
          if (request.body.earlyEntry) {
            const [updated] = await connection.execute<ResultSetHeader>(
              `UPDATE daily_allowances
               SET early_entry = TRUE
               WHERE id = ? AND early_entry = FALSE`,
              [legacyAllowance.id],
            )
            earlyEntryBonusApplied = updated.affectedRows > 0
          } else {
            earlyEntryBonusApplied = false
          }
        } else {
          try {
            await connection.execute(
              `INSERT INTO daily_allowances
                (id, deliverer_id, business_date, shift, value_cents, early_entry, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?)`,
              [
                randomUUID(),
                deliverer.id,
                businessDate,
                request.body.shift,
                allowanceCents,
                request.body.earlyEntry ?? false,
                timestamp,
              ],
            )
          } catch (error) {
            if (!isDuplicateEntryError(error)) {
              throw error
            }
            allowanceApplied = false
            if (request.body.earlyEntry) {
              const [updated] = await connection.execute<ResultSetHeader>(
                `UPDATE daily_allowances
                 SET early_entry = TRUE
                 WHERE deliverer_id = ? AND business_date = ? AND shift = ? AND early_entry = FALSE`,
                [deliverer.id, businessDate, request.body.shift],
              )
              earlyEntryBonusApplied = updated.affectedRows > 0
            } else {
              earlyEntryBonusApplied = false
            }
          }
        }
        await connection.execute('DELETE FROM deliverer_drafts WHERE deliverer_id = ?', [deliverer.id])
        await connection.commit()
        transactionStarted = false

        return reply.code(201).send({
          trip: {
            id: tripId,
            delivererId: deliverer.id,
            registeredAt: registeredAt.toISOString(),
            shift: request.body.shift,
            earlyEntry: Boolean(request.body.earlyEntry),
            routes: orderedRoutes.map((route) => ({
              id: route.id,
              name: route.name,
              valueCents: Number(route.value_cents),
            })),
            valueCents,
            allowanceApplied,
            earlyEntryBonusApplied,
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
