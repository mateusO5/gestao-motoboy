import type { FastifyInstance } from 'fastify'
import type { Pool, RowDataPacket } from 'mysql2/promise'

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

export async function registerReportRoutes(
  fastify: FastifyInstance,
  pool: Pool,
  config: Pick<AppConfig, 'businessTimeZone'>,
) {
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
