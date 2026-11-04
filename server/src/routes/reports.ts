import type { FastifyInstance } from 'fastify'
import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise'

import type { AppConfig } from '../config.js'
import { getDateRange, InvalidDateRangeError, type ReportPeriod } from '../domain/periods.js'
import { buildReport, type AllowanceReportRow, type TripReportRow } from '../domain/report.js'
import { notFound, validationError } from '../errors.js'

type ReportQuery = {
  period: ReportPeriod
  date: string
  delivererId?: string
}

interface DelivererIdRow extends RowDataPacket {
  id: string
}

interface TripReportDatabaseRow extends RowDataPacket, TripReportRow {}

interface DelivererNameRow extends RowDataPacket {
  id: string
  name: string
}

interface DetailRow extends RowDataPacket {
  trip_id: string
  registered_at: string
  route_name: string | null
  value_cents: number | string | null
}

interface AllowanceSumRow extends RowDataPacket {
  allowanceCents: number | string
}

type DetailTrip = {
  id: string
  registeredAt: string
  routes: { name: string; valueCents: number }[]
  valueCents: number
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

interface AllowanceReportDatabaseRow extends RowDataPacket, AllowanceReportRow {}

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
        `SELECT trips.id AS trip_id, trips.registered_at, trip_routes.route_name, trip_routes.value_cents
         FROM trips
         LEFT JOIN trip_routes ON trip_routes.trip_id = trips.id
         WHERE trips.deliverer_id = ? AND trips.registered_at >= ? AND trips.registered_at < ?
         ORDER BY trips.registered_at, trips.id, trip_routes.created_at, trip_routes.route_name`,
        [deliverer.id, range.startAt, range.endAt],
      )

      const tripsById = new Map<string, DetailTrip>()
      for (const row of rows) {
        let trip = tripsById.get(row.trip_id)
        if (!trip) {
          trip = {
            id: row.trip_id,
            registeredAt: new Date(`${String(row.registered_at).replace(' ', 'T')}Z`).toISOString(),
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

      const [allowanceRows] = await pool.execute<AllowanceSumRow[]>(
        `SELECT COALESCE(SUM(value_cents), 0) AS allowanceCents
         FROM daily_allowances
         WHERE deliverer_id = ? AND business_date >= ? AND business_date <= ?`,
        [deliverer.id, range.startDate, range.endDate],
      )
      const allowanceCents = trips.length > 0 ? Number(allowanceRows[0]?.allowanceCents ?? 0) : 0
      const variableValueCents = trips.reduce((sum, trip) => sum + trip.valueCents, 0)

      return {
        period: { type: request.query.period, startDate: range.startDate, endDate: range.endDate },
        deliverer: { id: deliverer.id, name: deliverer.name },
        trips,
        totals: {
          orders: trips.reduce((sum, trip) => sum + trip.routes.length, 0),
          trips: trips.length,
          variableValueCents,
          allowanceCents,
          totalValueCents: variableValueCents + allowanceCents,
        },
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

      const [tripRows] = await pool.execute<TripReportDatabaseRow[]>(
        `SELECT
           trips.deliverer_id,
           deliverers.name,
           COUNT(trip_routes.id) AS orders,
           COUNT(DISTINCT trips.id) AS trips,
           COALESCE(SUM(trip_routes.value_cents), 0) AS variableValueCents
         FROM trips
         INNER JOIN deliverers ON deliverers.id = trips.deliverer_id
         LEFT JOIN trip_routes ON trip_routes.trip_id = trips.id
         WHERE trips.registered_at >= ?
           AND trips.registered_at < ?
           ${delivererClause}
         GROUP BY trips.deliverer_id, deliverers.name`,
        reportParams,
      )

      const allowanceClause = request.query.delivererId ? 'AND deliverer_id = ?' : ''
      const allowanceParams = request.query.delivererId
        ? [range.startDate, range.endDate, request.query.delivererId]
        : [range.startDate, range.endDate]
      const [allowanceRows] = await pool.execute<AllowanceReportDatabaseRow[]>(
        `SELECT deliverer_id, SUM(value_cents) AS allowanceCents
         FROM daily_allowances
         WHERE business_date >= ? AND business_date <= ?
           ${allowanceClause}
         GROUP BY deliverer_id`,
        allowanceParams,
      )

      const report = buildReport(tripRows, allowanceRows)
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
