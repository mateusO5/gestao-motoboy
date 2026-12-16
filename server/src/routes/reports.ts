import { randomUUID } from 'node:crypto'

import type { FastifyInstance } from 'fastify'
import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise'

import type { AppConfig } from '../config.js'
import { getBusinessDate, getDateRange, InvalidDateRangeError, localDateTimeToUtc, type ReportPeriod } from '../domain/periods.js'
import { buildReport, type AllowanceReportRow, type TripReportRow } from '../domain/report.js'
import { resolveReportShift, type WorkShift } from '../domain/shifts.js'
import { AppError, notFound, validationError } from '../errors.js'

type ReportQuery = {
  period: ReportPeriod
  date: string
  delivererId?: string
}

interface DelivererIdRow extends RowDataPacket {
  id: string
}

interface DelivererNameRow extends RowDataPacket {
  id: string
  name: string
}

interface DelivererAllowanceRow extends RowDataPacket {
  id: string
  daily_allowance_cents: number | string
}

interface TripReportDatabaseRow extends RowDataPacket {
  trip_id: string
  deliverer_id: string
  name: string
  registered_at: string
  shift: WorkShift | null
  route_id: string | null
  route_name: string | null
  value_cents: number | string | null
}

interface DetailRow extends RowDataPacket {
  trip_id: string
  registered_at: string
  shift: WorkShift | null
  route_name: string | null
  value_cents: number | string | null
}

interface AllowanceReportDatabaseRow extends RowDataPacket {
  deliverer_id: string
  name: string
  business_date: string
  created_at: string
  shift: WorkShift | 'legacy' | 'unassigned'
  allowanceCents: number | string
  early_entry: boolean | number
}

interface AllowanceDetailDatabaseRow extends RowDataPacket {
  business_date: string
  created_at: string
  shift: WorkShift | 'legacy' | 'unassigned'
  value_cents: number | string
  early_entry: boolean | number
}

type DetailTrip = {
  id: string
  registeredAt: string
  shift: ReturnType<typeof resolveReportShift>
  routes: { name: string; valueCents: number }[]
  valueCents: number
}

interface DayDetailDatabaseRow extends RowDataPacket {
  trip_id: string
  deliverer_id: string
  deliverer_name: string
  registered_at: string
  trip_shift: WorkShift | null
  route_item_id: string | null
  route_id: string | null
  route_name: string | null
  value_cents: number | string | null
}

interface DayAllowanceDatabaseRow extends RowDataPacket {
  id: string
  deliverer_id: string
  deliverer_name: string
  business_date: string
  created_at: string
  shift: WorkShift | 'legacy' | 'unassigned'
  value_cents: number | string
  early_entry: boolean | number
}

interface ExistingTripDatabaseRow extends RowDataPacket {
  id: string
  deliverer_id: string
  registered_at: string
  shift: WorkShift | null
}

interface TripRouteIdRow extends RowDataPacket {
  id: string
}

interface ExistingAllowanceDatabaseRow extends RowDataPacket {
  id: string
  deliverer_id: string
  business_date: string
  shift: WorkShift | 'legacy' | 'unassigned'
}

interface LegacyAllowanceRow extends RowDataPacket {
  id: string
  created_at: string
}

interface LegacyTripDatabaseRow extends RowDataPacket {
  registered_at: string
  shift: WorkShift | null
}

const detailQuerySchema = {
  querystring: {
    type: 'object',
    additionalProperties: false,
    required: ['period', 'date', 'delivererId'],
    properties: {
      period: { type: 'string', enum: ['day', 'week', 'month'] },
      date: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
      delivererId: { type: 'string', minLength: 1, maxLength: 80 },
    },
  },
} as const

const reportQuerySchema = {
  querystring: {
    type: 'object',
    additionalProperties: false,
    required: ['period', 'date'],
    properties: {
      period: { type: 'string', enum: ['day', 'week', 'month'] },
      date: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
      delivererId: { type: 'string', minLength: 1, maxLength: 80 },
    },
  },
} as const

const resetBodySchema = {
  body: {
    type: 'object',
    additionalProperties: false,
    required: ['date'],
    properties: { date: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' } },
  },
} as const

const dayDetailsQuerySchema = {
  querystring: {
    type: 'object',
    additionalProperties: false,
    required: ['date'],
    properties: {
      date: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
      delivererId: { type: 'string', minLength: 1, maxLength: 80 },
    },
  },
} as const

const tripIdParamsSchema = {
  params: {
    type: 'object',
    required: ['tripId'],
    properties: { tripId: { type: 'string', minLength: 1, maxLength: 80 } },
  },
} as const

const tripUpdateBodySchema = {
  body: {
    type: 'object',
    additionalProperties: false,
    required: ['delivererId', 'date', 'shift', 'routes'],
    properties: {
      delivererId: { type: 'string', minLength: 1, maxLength: 80 },
      date: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
      shift: { type: 'string', enum: ['afternoon', 'night'] },
      routes: {
        type: 'array',
        maxItems: 200,
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['id', 'valueCents'],
          properties: {
            id: { type: 'string', minLength: 1, maxLength: 80 },
            valueCents: { type: 'integer', minimum: 0, maximum: 1000000 },
          },
        },
      },
    },
  },
} as const

const allowanceIdParamsSchema = {
  params: {
    type: 'object',
    required: ['allowanceId'],
    properties: { allowanceId: { type: 'string', minLength: 1, maxLength: 80 } },
  },
} as const

const allowanceUpdateBodySchema = {
  body: {
    type: 'object',
    additionalProperties: false,
    required: ['delivererId', 'date', 'shift', 'valueCents', 'earlyEntry'],
    properties: {
      delivererId: { type: 'string', minLength: 1, maxLength: 80 },
      date: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
      shift: { type: 'string', enum: ['afternoon', 'night', 'unassigned'] },
      valueCents: { type: 'integer', minimum: 0, maximum: 1000000 },
      earlyEntry: { type: 'boolean' },
    },
  },
} as const

async function ensureShiftAllowance(
  connection: PoolConnection,
  delivererId: string,
  businessDate: string,
  shift: WorkShift,
  timeZone: string,
) {
  const [legacyRows] = await connection.execute<LegacyAllowanceRow[]>(
    `SELECT id, created_at FROM daily_allowances
     WHERE deliverer_id = ? AND business_date = ? AND shift = 'legacy'
     LIMIT 1 FOR UPDATE`,
    [delivererId, businessDate],
  )
  if (legacyRows.some((row) =>
    resolveReportShift(
      'legacy',
      new Date(`${String(row.created_at).replace(' ', 'T')}Z`),
      timeZone,
    ) === shift,
  )) {
    return
  }

  const [existingRows] = await connection.execute<Array<RowDataPacket & { id: string }>>(
    'SELECT id FROM daily_allowances WHERE deliverer_id = ? AND business_date = ? AND shift = ? LIMIT 1',
    [delivererId, businessDate, shift],
  )
  if (existingRows[0]) {
    return
  }

  const [delivererRows] = await connection.execute<DelivererAllowanceRow[]>(
    'SELECT id, daily_allowance_cents FROM deliverers WHERE id = ? LIMIT 1 FOR UPDATE',
    [delivererId],
  )
  const deliverer = delivererRows[0]
  if (!deliverer) {
    throw notFound('O entregador não foi encontrado.')
  }
  const [overrideRows] = await connection.execute<Array<RowDataPacket & { value_cents: number | string }>>(
    `SELECT value_cents FROM daily_allowance_overrides
     WHERE deliverer_id = ? AND business_date = ? AND shift IN (?, 'legacy')
     ORDER BY shift = ? DESC LIMIT 1 FOR UPDATE`,
    [delivererId, businessDate, shift, shift],
  )
  const valueCents = Number(overrideRows[0]?.value_cents ?? deliverer.daily_allowance_cents)
  await connection.execute(
    `INSERT INTO daily_allowances
      (id, deliverer_id, business_date, shift, value_cents, early_entry, created_at)
     VALUES (?, ?, ?, ?, ?, FALSE, UTC_TIMESTAMP(3))`,
    [randomUUID(), delivererId, businessDate, shift, valueCents],
  )
}

async function reconcileShiftAllowance(
  connection: PoolConnection,
  delivererId: string,
  date: string,
  shift: WorkShift,
  timeZone: string,
) {
  const range = getDateRange('day', date, timeZone)
  const [tripRows] = await connection.execute<Array<RowDataPacket & { tripCount: number | string }>>(
    `SELECT COUNT(*) AS tripCount FROM trips
     WHERE deliverer_id = ? AND shift = ? AND registered_at >= ? AND registered_at < ?`,
    [delivererId, shift, range.startAt, range.endAt],
  )
  if (Number(tripRows[0]?.tripCount ?? 0) === 0) {
    await connection.execute(
      'DELETE FROM daily_allowances WHERE deliverer_id = ? AND business_date = ? AND shift = ?',
      [delivererId, date, shift],
    )
    return
  }
  await ensureShiftAllowance(connection, delivererId, date, shift, timeZone)
}

async function reconcileLegacyAllowance(
  connection: PoolConnection,
  delivererId: string,
  date: string,
  shift: ReturnType<typeof resolveReportShift>,
  timeZone: string,
) {
  const [legacyRows] = await connection.execute<LegacyAllowanceRow[]>(
    `SELECT id, created_at FROM daily_allowances
     WHERE deliverer_id = ? AND business_date = ? AND shift = 'legacy'
     LIMIT 1 FOR UPDATE`,
    [delivererId, date],
  )
  const allowance = legacyRows[0]
  if (!allowance) return

  const allowanceShift = resolveReportShift(
    'legacy',
    new Date(`${String(allowance.created_at).replace(' ', 'T')}Z`),
    timeZone,
  )
  if (allowanceShift !== shift) return

  const range = getDateRange('day', date, timeZone)
  const [tripRows] = await connection.execute<LegacyTripDatabaseRow[]>(
    `SELECT registered_at, shift FROM trips
     WHERE deliverer_id = ? AND registered_at >= ? AND registered_at < ?`,
    [delivererId, range.startAt, range.endAt],
  )
  const hasMatchingTrip = tripRows.some((row) => {
    const instant = new Date(`${String(row.registered_at).replace(' ', 'T')}Z`)
    return resolveReportShift(row.shift, instant, timeZone) === shift
  })
  if (!hasMatchingTrip) {
    await connection.execute('DELETE FROM daily_allowances WHERE id = ?', [allowance.id])
  }
}

function isDuplicateEntryError(error: unknown): error is { code: 'ER_DUP_ENTRY' } {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ER_DUP_ENTRY'
}

export async function registerReportRoutes(
  fastify: FastifyInstance,
  pool: Pool,
  config: Pick<AppConfig, 'businessTimeZone'>,
) {
  // Apaga definitivamente saídas e diárias do dia, além de todos os rascunhos de rotas.
  fastify.post<{ Body: { date: string } }>(
    '/reports/reset',
    { schema: resetBodySchema, preHandler: fastify.authenticate },
    async (request) => {
      let range
      try {
        range = getDateRange('day', request.body.date, config.businessTimeZone)
      } catch (error) {
        if (error instanceof InvalidDateRangeError) {
          throw validationError('A data informada não é uma data válida.')
        }
        throw error
      }

      const connection = await pool.getConnection()
      try {
        await connection.beginTransaction()
        const tripFilter = 'SELECT id FROM trips WHERE registered_at >= ? AND registered_at < ?'
        await connection.execute(
          `DELETE FROM trip_routes WHERE trip_id IN (SELECT id FROM (${tripFilter}) AS day_trips)`,
          [range.startAt, range.endAt],
        )
        const [trips] = await connection.execute<ResultSetHeader>(
          'DELETE FROM trips WHERE registered_at >= ? AND registered_at < ?',
          [range.startAt, range.endAt],
        )
        await connection.execute('DELETE FROM daily_allowances WHERE business_date = ?', [range.startDate])
        await connection.execute('DELETE FROM daily_allowance_overrides WHERE business_date = ?', [range.startDate])
        await connection.execute('DELETE FROM deliverer_drafts')
        await connection.commit()
        return { date: range.startDate, deletedTrips: trips.affectedRows }
      } catch (error) {
        await connection.rollback()
        throw error
      } finally {
        connection.release()
      }
    },
  )

  fastify.get<{ Querystring: { date: string; delivererId?: string } }>(
    '/reports/day-details',
    { schema: dayDetailsQuerySchema, preHandler: fastify.authenticate },
    async (request) => {
      let range
      try {
        range = getDateRange('day', request.query.date, config.businessTimeZone)
      } catch (error) {
        if (error instanceof InvalidDateRangeError) {
          throw validationError('A data informada não é uma data válida.')
        }
        throw error
      }

      if (request.query.delivererId) {
        const [deliverers] = await pool.execute<DelivererIdRow[]>(
          'SELECT id FROM deliverers WHERE id = ? LIMIT 1',
          [request.query.delivererId],
        )
        if (!deliverers[0]) {
          throw notFound('O entregador não foi encontrado.')
        }
      }

      const delivererClause = request.query.delivererId ? 'AND trips.deliverer_id = ?' : ''
      const params = request.query.delivererId
        ? [range.startAt, range.endAt, request.query.delivererId]
        : [range.startAt, range.endAt]
      const [tripRows] = await pool.execute<DayDetailDatabaseRow[]>(
        `SELECT trips.id AS trip_id, trips.deliverer_id, deliverers.name AS deliverer_name,
                trips.registered_at, trips.shift AS trip_shift,
                trip_routes.id AS route_item_id, trip_routes.route_id, trip_routes.route_name,
                trip_routes.value_cents
         FROM trips
         INNER JOIN deliverers ON deliverers.id = trips.deliverer_id
         LEFT JOIN trip_routes ON trip_routes.trip_id = trips.id
         WHERE trips.registered_at >= ? AND trips.registered_at < ? ${delivererClause}
         ORDER BY trips.registered_at, trips.id, trip_routes.created_at, trip_routes.route_name`,
        params,
      )

      const tripsById = new Map<string, {
        id: string
        delivererId: string
        delivererName: string
        date: string
        shift: ReturnType<typeof resolveReportShift>
        registeredAt: string
        routes: { id: string; routeId: string; name: string; valueCents: number }[]
        valueCents: number
      }>()
      for (const row of tripRows) {
        const registeredAt = new Date(`${String(row.registered_at).replace(' ', 'T')}Z`)
        let trip = tripsById.get(row.trip_id)
        if (!trip) {
          trip = {
            id: row.trip_id,
            delivererId: row.deliverer_id,
            delivererName: row.deliverer_name,
            date: range.startDate,
            shift: resolveReportShift(row.trip_shift, registeredAt, config.businessTimeZone),
            registeredAt: registeredAt.toISOString(),
            routes: [],
            valueCents: 0,
          }
          tripsById.set(row.trip_id, trip)
        }
        if (row.route_item_id && row.route_id && row.route_name) {
          const valueCents = Number(row.value_cents)
          trip.routes.push({ id: row.route_item_id, routeId: row.route_id, name: row.route_name, valueCents })
          trip.valueCents += valueCents
        }
      }

      const allowanceClause = request.query.delivererId ? 'AND daily_allowances.deliverer_id = ?' : ''
      const allowanceParams = request.query.delivererId
        ? [range.startDate, request.query.delivererId]
        : [range.startDate]
      const [allowanceRows] = await pool.execute<DayAllowanceDatabaseRow[]>(
        `SELECT daily_allowances.id, daily_allowances.deliverer_id,
                deliverers.name AS deliverer_name, daily_allowances.business_date,
                daily_allowances.created_at, daily_allowances.shift,
                daily_allowances.value_cents, daily_allowances.early_entry
         FROM daily_allowances
         INNER JOIN deliverers ON deliverers.id = daily_allowances.deliverer_id
         WHERE daily_allowances.business_date = ? ${allowanceClause}
         ORDER BY deliverers.name, daily_allowances.shift`,
        allowanceParams,
      )
      const allowances = allowanceRows.map((row) => {
        const createdAt = new Date(`${String(row.created_at).replace(' ', 'T')}Z`)
        return {
          id: row.id,
          delivererId: row.deliverer_id,
          delivererName: row.deliverer_name,
          date: row.business_date,
          shift: resolveReportShift(row.shift, createdAt, config.businessTimeZone),
          valueCents: Number(row.value_cents),
          earlyEntry: Boolean(row.early_entry),
        }
      })

      return { trips: [...tripsById.values()], allowances }
    },
  )

  // Detalhe das saídas de um entregador no período, usado no relatório em PDF.
  fastify.get<{ Querystring: Required<ReportQuery> }>(
    '/reports/deliverer-detail',
    { schema: detailQuerySchema, preHandler: fastify.authenticate },
    async (request) => {
      let range
      try {
        range = getDateRange(request.query.period, request.query.date, config.businessTimeZone)
      } catch (error) {
        if (error instanceof InvalidDateRangeError) {
          throw validationError('A data informada não é uma data válida.')
        }
        throw error
      }

      const [deliverers] = await pool.execute<DelivererNameRow[]>(
        'SELECT id, name FROM deliverers WHERE id = ? LIMIT 1',
        [request.query.delivererId],
      )
      const deliverer = deliverers[0]
      if (!deliverer) {
        throw notFound('O entregador não foi encontrado.')
      }

      const [rows] = await pool.execute<DetailRow[]>(
        `SELECT trips.id AS trip_id, trips.registered_at, trips.shift,
                trip_routes.route_name, trip_routes.value_cents
         FROM trips
         LEFT JOIN trip_routes ON trip_routes.trip_id = trips.id
         WHERE trips.deliverer_id = ? AND trips.registered_at >= ? AND trips.registered_at < ?
         ORDER BY trips.registered_at, trips.id, trip_routes.created_at, trip_routes.route_name`,
        [deliverer.id, range.startAt, range.endAt],
      )

      const tripsById = new Map<string, DetailTrip>()
      for (const row of rows) {
        const registeredAt = new Date(`${String(row.registered_at).replace(' ', 'T')}Z`)
        let trip = tripsById.get(row.trip_id)
        if (!trip) {
          trip = {
            id: row.trip_id,
            registeredAt: registeredAt.toISOString(),
            shift: resolveReportShift(row.shift, registeredAt, config.businessTimeZone),
            routes: [],
            valueCents: 0,
          }
          tripsById.set(row.trip_id, trip)
        }
        if (row.route_name) {
          trip.routes.push({ name: row.route_name, valueCents: Number(row.value_cents) })
          trip.valueCents += Number(row.value_cents)
        }
      }
      const trips = [...tripsById.values()]

      const [allowanceRows] = await pool.execute<AllowanceDetailDatabaseRow[]>(
        `SELECT business_date, created_at, shift, value_cents, early_entry
         FROM daily_allowances
         WHERE deliverer_id = ? AND business_date >= ? AND business_date <= ?`,
        [deliverer.id, range.startDate, range.endDate],
      )
      const allowances = allowanceRows.map((row) => {
        const createdAt = new Date(`${String(row.created_at).replace(' ', 'T')}Z`)
        return {
          date: String(row.business_date).slice(0, 10),
          shift: resolveReportShift(row.shift, createdAt, config.businessTimeZone),
          valueCents: Number(row.value_cents),
          earlyEntry: Boolean(row.early_entry),
        }
      })
      const allowanceCents = allowanceRows.reduce((sum, row) => sum + Number(row.value_cents), 0)
      const earlyEntryBonusCents = allowanceRows.reduce((sum, row) => {
        const createdAt = new Date(`${String(row.created_at).replace(' ', 'T')}Z`)
        const shift = resolveReportShift(row.shift, createdAt, config.businessTimeZone)
        return sum + (shift === 'night' && Boolean(row.early_entry) ? 1000 : 0)
      }, 0)
      const variableValueCents = trips.reduce((sum, trip) => sum + trip.valueCents, 0)

      return {
        period: { type: request.query.period, startDate: range.startDate, endDate: range.endDate },
        deliverer: { id: deliverer.id, name: deliverer.name },
        allowances,
        trips,
        totals: {
          orders: trips.reduce((sum, trip) => sum + trip.routes.length, 0),
          trips: trips.length,
          variableValueCents,
          allowanceCents,
          earlyEntryBonusCents,
          totalValueCents: variableValueCents + allowanceCents + earlyEntryBonusCents,
        },
      }
    },
  )

  fastify.patch<{
    Params: { tripId: string }
    Body: {
      delivererId: string
      date: string
      shift: WorkShift
      routes: { id: string; valueCents: number }[]
    }
  }>(
    '/reports/trips/:tripId',
    { schema: { ...tripIdParamsSchema, ...tripUpdateBodySchema }, preHandler: fastify.authenticate },
    async (request) => {
      let nextRange
      try {
        nextRange = getDateRange('day', request.body.date, config.businessTimeZone)
      } catch (error) {
        if (error instanceof InvalidDateRangeError) {
          throw validationError('A data informada não é uma data válida.')
        }
        throw error
      }

      const connection = await pool.getConnection()
      try {
        await connection.beginTransaction()
        const [tripRows] = await connection.execute<ExistingTripDatabaseRow[]>(
          'SELECT id, deliverer_id, registered_at, shift FROM trips WHERE id = ? LIMIT 1 FOR UPDATE',
          [request.params.tripId],
        )
        const trip = tripRows[0]
        if (!trip) {
          throw notFound('A saída não foi encontrada.')
        }
        const [delivererRows] = await connection.execute<DelivererNameRow[]>(
          'SELECT id, name FROM deliverers WHERE id = ? LIMIT 1',
          [request.body.delivererId],
        )
        if (!delivererRows[0]) {
          throw notFound('O entregador não foi encontrado.')
        }
        await connection.execute<Array<RowDataPacket & { id: string }>>(
          'SELECT id FROM deliverers WHERE id IN (?, ?) ORDER BY id FOR UPDATE',
          [trip.deliverer_id, request.body.delivererId],
        )

        const [routeRows] = await connection.execute<TripRouteIdRow[]>(
          'SELECT id FROM trip_routes WHERE trip_id = ? FOR UPDATE',
          [trip.id],
        )
        const routeIds = new Set(routeRows.map((row) => row.id))
        if (
          new Set(request.body.routes.map((route) => route.id)).size !== request.body.routes.length ||
          request.body.routes.some((route) => !routeIds.has(route.id))
        ) {
          throw validationError('As rotas enviadas não correspondem às rotas cadastradas nesta saída.')
        }

        const previousInstant = new Date(`${String(trip.registered_at).replace(' ', 'T')}Z`)
        const previousDate = getBusinessDate(previousInstant, config.businessTimeZone)
        const previousShift = resolveReportShift(trip.shift, previousInstant, config.businessTimeZone)
        const registeredAt = localDateTimeToUtc(
          request.body.date,
          request.body.shift === 'afternoon' ? 11 : 17,
          0,
          config.businessTimeZone,
        )
        const keptRouteIds = new Set(request.body.routes.map((route) => route.id))
        for (const routeRow of routeRows) {
          if (!keptRouteIds.has(routeRow.id)) {
            await connection.execute('DELETE FROM trip_routes WHERE id = ? AND trip_id = ?', [routeRow.id, trip.id])
          }
        }
        if (request.body.routes.length === 0) {
          await connection.execute('DELETE FROM trips WHERE id = ?', [trip.id])
        } else {
          await connection.execute(
            'UPDATE trips SET deliverer_id = ?, registered_at = ?, shift = ? WHERE id = ?',
            [request.body.delivererId, registeredAt, request.body.shift, trip.id],
          )
        }
        for (const route of request.body.routes) {
          await connection.execute(
            'UPDATE trip_routes SET value_cents = ? WHERE id = ? AND trip_id = ?',
            [route.valueCents, route.id, trip.id],
          )
        }

        const shiftChanged =
          request.body.routes.length === 0 ||
          trip.deliverer_id !== request.body.delivererId ||
          previousDate !== request.body.date ||
          previousShift !== request.body.shift
        if (shiftChanged) {
          if (trip.shift) {
            await reconcileShiftAllowance(connection, trip.deliverer_id, previousDate, trip.shift, config.businessTimeZone)
          }
          await reconcileLegacyAllowance(connection, trip.deliverer_id, previousDate, previousShift, config.businessTimeZone)
        }
        if (request.body.routes.length > 0) {
          await reconcileShiftAllowance(
            connection,
            request.body.delivererId,
            nextRange.startDate,
            request.body.shift,
            config.businessTimeZone,
          )
        }
        await connection.commit()
        return { updated: true }
      } catch (error) {
        await connection.rollback()
        if (isDuplicateEntryError(error)) {
          throw new AppError(409, 'ALLOWANCE_CONFLICT', 'Já existe uma diária para esse entregador, data e turno.')
        }
        throw error
      } finally {
        connection.release()
      }
    },
  )

  fastify.delete<{ Params: { tripId: string } }>(
    '/reports/trips/:tripId',
    { schema: tripIdParamsSchema, preHandler: fastify.authenticate },
    async (request, reply) => {
      const connection = await pool.getConnection()
      try {
        await connection.beginTransaction()
        const [tripRows] = await connection.execute<ExistingTripDatabaseRow[]>(
          'SELECT id, deliverer_id, registered_at, shift FROM trips WHERE id = ? LIMIT 1 FOR UPDATE',
          [request.params.tripId],
        )
        const trip = tripRows[0]
        if (!trip) {
          throw notFound('A saída não foi encontrada.')
        }
        await connection.execute<Array<RowDataPacket & { id: string }>>(
          'SELECT id FROM deliverers WHERE id = ? FOR UPDATE',
          [trip.deliverer_id],
        )
        const businessDate = getBusinessDate(
          new Date(`${String(trip.registered_at).replace(' ', 'T')}Z`),
          config.businessTimeZone,
        )
        const previousInstant = new Date(`${String(trip.registered_at).replace(' ', 'T')}Z`)
        const previousShift = resolveReportShift(trip.shift, previousInstant, config.businessTimeZone)
        await connection.execute('DELETE FROM trip_routes WHERE trip_id = ?', [trip.id])
        await connection.execute('DELETE FROM trips WHERE id = ?', [trip.id])
        if (trip.shift) {
          await reconcileShiftAllowance(
            connection,
            trip.deliverer_id,
            businessDate,
            trip.shift,
            config.businessTimeZone,
          )
        }
        await reconcileLegacyAllowance(
          connection,
          trip.deliverer_id,
          businessDate,
          previousShift,
          config.businessTimeZone,
        )
        await connection.commit()
        return reply.code(204).send()
      } catch (error) {
        await connection.rollback()
        throw error
      } finally {
        connection.release()
      }
    },
  )

  fastify.patch<{
    Params: { allowanceId: string }
    Body: {
      delivererId: string
      date: string
      shift: 'afternoon' | 'night' | 'unassigned'
      valueCents: number
      earlyEntry: boolean
    }
  }>(
    '/reports/allowances/:allowanceId',
    { schema: { ...allowanceIdParamsSchema, ...allowanceUpdateBodySchema }, preHandler: fastify.authenticate },
    async (request) => {
      let range
      try {
        range = getDateRange('day', request.body.date, config.businessTimeZone)
      } catch (error) {
        if (error instanceof InvalidDateRangeError) {
          throw validationError('A data informada não é uma data válida.')
        }
        throw error
      }
      if (request.body.earlyEntry && request.body.shift !== 'night') {
        throw validationError('A entrada antecipada só pode ser aplicada ao turno da noite.')
      }

      const connection = await pool.getConnection()
      try {
        await connection.beginTransaction()
        const [allowanceRows] = await connection.execute<ExistingAllowanceDatabaseRow[]>(
          `SELECT id, deliverer_id, business_date, shift FROM daily_allowances
           WHERE id = ? LIMIT 1 FOR UPDATE`,
          [request.params.allowanceId],
        )
        const allowance = allowanceRows[0]
        if (!allowance) {
          throw notFound('A diária não foi encontrada.')
        }
        const [delivererRows] = await connection.execute<DelivererNameRow[]>(
          'SELECT id, name FROM deliverers WHERE id = ? LIMIT 1',
          [request.body.delivererId],
        )
        if (!delivererRows[0]) {
          throw notFound('O entregador não foi encontrado.')
        }

        const storedShift = request.body.shift
        const previousOverrideShift = allowance.shift
        const nextOverrideShift = storedShift
        if (
          allowance.deliverer_id !== request.body.delivererId ||
          allowance.business_date !== range.startDate ||
          previousOverrideShift !== nextOverrideShift
        ) {
          await connection.execute(
            `DELETE FROM daily_allowance_overrides
             WHERE deliverer_id = ? AND business_date = ? AND shift = ?`,
            [allowance.deliverer_id, allowance.business_date, previousOverrideShift],
          )
        }
        await connection.execute(
          `UPDATE daily_allowances
           SET deliverer_id = ?, business_date = ?, shift = ?, value_cents = ?, early_entry = ?
           WHERE id = ?`,
          [
            request.body.delivererId,
            range.startDate,
            storedShift,
            request.body.valueCents,
            request.body.earlyEntry,
            allowance.id,
          ],
        )
        await connection.execute(
          `INSERT INTO daily_allowance_overrides (deliverer_id, business_date, shift, value_cents, updated_at)
           VALUES (?, ?, ?, ?, UTC_TIMESTAMP(3))
           ON DUPLICATE KEY UPDATE value_cents = VALUES(value_cents), updated_at = UTC_TIMESTAMP(3)`,
          [request.body.delivererId, range.startDate, nextOverrideShift, request.body.valueCents],
        )
        await connection.commit()
        return {
          allowance: {
            id: allowance.id,
            delivererId: request.body.delivererId,
            delivererName: delivererRows[0].name,
            date: range.startDate,
            shift: request.body.shift,
            valueCents: request.body.valueCents,
            earlyEntry: request.body.earlyEntry,
          },
        }
      } catch (error) {
        await connection.rollback()
        if (isDuplicateEntryError(error)) {
          throw new AppError(409, 'ALLOWANCE_CONFLICT', 'Já existe uma diária para esse entregador, data e turno.')
        }
        throw error
      } finally {
        connection.release()
      }
    },
  )

  fastify.delete<{ Params: { allowanceId: string } }>(
    '/reports/allowances/:allowanceId',
    { schema: allowanceIdParamsSchema, preHandler: fastify.authenticate },
    async (request, reply) => {
      const connection = await pool.getConnection()
      try {
        await connection.beginTransaction()
        const [allowanceRows] = await connection.execute<ExistingAllowanceDatabaseRow[]>(
          `SELECT id, deliverer_id, business_date, shift FROM daily_allowances
           WHERE id = ? LIMIT 1 FOR UPDATE`,
          [request.params.allowanceId],
        )
        const allowance = allowanceRows[0]
        if (!allowance) {
          throw notFound('A diária não foi encontrada.')
        }
        await connection.execute('DELETE FROM daily_allowances WHERE id = ?', [allowance.id])
        await connection.execute(
          `DELETE FROM daily_allowance_overrides
           WHERE deliverer_id = ? AND business_date = ? AND shift = ?`,
          [allowance.deliverer_id, allowance.business_date, allowance.shift],
        )
        await connection.commit()
        return reply.code(204).send()
      } catch (error) {
        await connection.rollback()
        throw error
      } finally {
        connection.release()
      }
    },
  )

  fastify.get<{ Querystring: ReportQuery }>(
    '/reports',
    { schema: reportQuerySchema, preHandler: fastify.authenticate },
    async (request) => {
      let range
      try {
        range = getDateRange(request.query.period, request.query.date, config.businessTimeZone)
      } catch (error) {
        if (error instanceof InvalidDateRangeError) {
          throw validationError('A data informada não é uma data válida.')
        }
        throw error
      }

      if (request.query.delivererId) {
        const [deliverers] = await pool.execute<DelivererIdRow[]>(
          'SELECT id FROM deliverers WHERE id = ? LIMIT 1',
          [request.query.delivererId],
        )
        if (!deliverers[0]) {
          throw notFound('O entregador não foi encontrado.')
        }
      }

      const delivererClause = request.query.delivererId ? 'AND trips.deliverer_id = ?' : ''
      const reportParams = request.query.delivererId
        ? [range.startAt, range.endAt, request.query.delivererId]
        : [range.startAt, range.endAt]

      const [databaseTripRows] = await pool.execute<TripReportDatabaseRow[]>(
        `SELECT
           trips.id AS trip_id,
           trips.deliverer_id,
           deliverers.name,
           trips.registered_at,
           trips.shift,
           trip_routes.id AS route_id,
           trip_routes.route_name,
           trip_routes.value_cents
         FROM trips
         INNER JOIN deliverers ON deliverers.id = trips.deliverer_id
         LEFT JOIN trip_routes ON trip_routes.trip_id = trips.id
         WHERE trips.registered_at >= ?
           AND trips.registered_at < ?
           ${delivererClause}
         ORDER BY trips.registered_at, trips.id, trip_routes.created_at`,
        reportParams,
      )

      const groupedTrips = new Map<string, TripReportRow>()
      for (const row of databaseTripRows) {
        const instant = new Date(`${String(row.registered_at).replace(' ', 'T')}Z`)
        let trip = groupedTrips.get(row.trip_id)
        if (!trip) {
          trip = {
            tripId: row.trip_id,
            delivererId: row.deliverer_id,
            name: row.name,
            businessDate: getBusinessDate(instant, config.businessTimeZone),
            shift: resolveReportShift(row.shift, instant, config.businessTimeZone),
            orders: 0,
            variableValueCents: 0,
          }
          groupedTrips.set(row.trip_id, trip)
        }
        if (row.route_id) {
          trip.orders = Number(trip.orders) + 1
          trip.variableValueCents = Number(trip.variableValueCents) + Number(row.value_cents)
        }
      }

      const allowanceClause = request.query.delivererId ? 'AND daily_allowances.deliverer_id = ?' : ''
      const allowanceParams = request.query.delivererId
        ? [range.startDate, range.endDate, request.query.delivererId]
        : [range.startDate, range.endDate]
      const [allowanceRows] = await pool.execute<AllowanceReportDatabaseRow[]>(
        `SELECT daily_allowances.deliverer_id, deliverers.name, daily_allowances.business_date,
                daily_allowances.created_at, daily_allowances.shift,
                daily_allowances.value_cents AS allowanceCents, daily_allowances.early_entry
         FROM daily_allowances
         INNER JOIN deliverers ON deliverers.id = daily_allowances.deliverer_id
         WHERE daily_allowances.business_date >= ? AND daily_allowances.business_date <= ?
           ${allowanceClause}
         ORDER BY daily_allowances.business_date`,
        allowanceParams,
      )

      const normalizedAllowances: AllowanceReportRow[] = allowanceRows.map((row) => {
        const createdAt = new Date(`${String(row.created_at).replace(' ', 'T')}Z`)
        return {
          delivererId: row.deliverer_id,
          name: row.name,
          businessDate: row.business_date,
          shift: resolveReportShift(row.shift, createdAt, config.businessTimeZone),
          allowanceCents: row.allowanceCents,
          earlyEntry: row.early_entry,
        }
      })
      const report = buildReport([...groupedTrips.values()], normalizedAllowances, range.startDate, range.endDate)
      return {
        period: {
          type: request.query.period,
          startDate: range.startDate,
          endDate: range.endDate,
        },
        ...report,
      }
    },
  )
}
