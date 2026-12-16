import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'

import type { RowDataPacket } from 'mysql2/promise'
import type { PoolConnection } from 'mysql2/promise'
import { describe, expect, it } from 'vitest'

import { INITIAL_ROUTES } from '../../../shared/routes.js'
import { buildApp } from '../app.js'
import { getBusinessDate } from '../domain/periods.js'
import { hashPassword } from '../security/password.js'
import { createDatabasePool } from './pool.js'
import { runMigrations } from './migrate.js'
import { seedDatabase, INITIAL_DELIVERERS } from './seed.js'

const databaseName = process.env.MYSQL_TEST_DATABASE?.trim()
if (databaseName && !databaseName.endsWith('_test')) {
  throw new Error('MYSQL_TEST_DATABASE must end with "_test" to protect non-test databases.')
}

const migrationsDirectory = fileURLToPath(new URL('../../db/migrations/', import.meta.url))
const databaseValues = [
  process.env.MYSQL_TEST_HOST,
  process.env.MYSQL_TEST_USER,
  process.env.MYSQL_TEST_DATABASE,
]
const hasAnyDatabaseSetting = databaseValues.some((value) => Boolean(value))
const databaseConfigured = databaseValues.every((value) => Boolean(value))
const databaseConfig = {
  host: process.env.MYSQL_TEST_HOST ?? '',
  port: Number(process.env.MYSQL_TEST_PORT ?? 3306),
  user: process.env.MYSQL_TEST_USER ?? '',
  password: process.env.MYSQL_TEST_PASSWORD ?? '',
  name: databaseName ?? '',
  ssl: process.env.MYSQL_TEST_SSL === 'true',
}

if (hasAnyDatabaseSetting && !databaseConfigured) {
  throw new Error('Set MYSQL_TEST_HOST, MYSQL_TEST_USER, and MYSQL_TEST_DATABASE together to run MySQL integration tests.')
}

describe.skipIf(!databaseConfigured)('MySQL migration and seed integration', () => {
  it('migrates, seeds, authenticates, records trips and reports idempotent allowances', async () => {
    if (!databaseName) {
      throw new Error('MYSQL_TEST_DATABASE is required for integration tests.')
    }

    const pool = createDatabasePool(databaseConfig)
    let connection: PoolConnection | undefined
    let app: Awaited<ReturnType<typeof buildApp>> | undefined

    try {
      connection = await pool.getConnection()
      await runMigrations(connection, migrationsDirectory)
      expect(await runMigrations(connection, migrationsDirectory)).toEqual([])

      await seedDatabase(connection)
      await seedDatabase(connection)

      const routePlaceholders = INITIAL_ROUTES.map(() => '?').join(', ')
      const [routeRows] = await connection.execute<Array<RowDataPacket & { count: number }>>(
        `SELECT COUNT(*) AS count FROM routes WHERE id IN (${routePlaceholders})`,
        INITIAL_ROUTES.map((route) => route.id),
      )
      const delivererPlaceholders = INITIAL_DELIVERERS.map(() => '?').join(', ')
      const [delivererRows] = await connection.execute<Array<RowDataPacket & { count: number }>>(
        `SELECT COUNT(*) AS count FROM deliverers WHERE id IN (${delivererPlaceholders})`,
        INITIAL_DELIVERERS.map((deliverer) => deliverer.id),
      )

      expect(Number(routeRows[0]?.count)).toBe(INITIAL_ROUTES.length)
      expect(Number(delivererRows[0]?.count)).toBe(INITIAL_DELIVERERS.length)

      const config = {
        nodeEnv: 'test',
        host: '127.0.0.1',
        port: 3000,
        businessTimeZone: 'America/Bahia',
        allowedOrigins: ['http://localhost:5173'],
        database: databaseConfig,
      }
      app = await buildApp(config, pool)

      const adminLogin = `integration-${randomUUID()}`
      const adminPassword = 'integration-test-password'
      const adminId = randomUUID()
      const timestamp = new Date()
      await pool.execute(
        `INSERT INTO admins (id, login, password_hash, active, created_at, updated_at)
         VALUES (?, ?, ?, TRUE, ?, ?)`,
        [adminId, adminLogin, await hashPassword(adminPassword), timestamp, timestamp],
      )

      const loginResponse = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { login: adminLogin, password: adminPassword },
      })
      expect(loginResponse.statusCode).toBe(200)
      const setCookieHeader = loginResponse.headers['set-cookie']
      const sessionCookie = (Array.isArray(setCookieHeader) ? setCookieHeader[0] : setCookieHeader)?.split(';', 1)[0]
      const setCookieValue = Array.isArray(setCookieHeader) ? setCookieHeader.join('; ') : setCookieHeader ?? ''
      if (!sessionCookie) throw new Error('Expected the login response to set a session cookie.')
      expect(loginResponse.json()).toMatchObject({ admin: { id: adminId, login: adminLogin } })
      expect(loginResponse.json()).not.toHaveProperty('token')
      expect(setCookieValue).toContain('HttpOnly')
      const sessionHeaders = { cookie: sessionCookie, 'x-requested-with': 'XMLHttpRequest' }

      const sessionResponse = await app.inject({
        method: 'GET',
        url: '/api/v1/auth/session',
        headers: sessionHeaders,
      })
      expect(sessionResponse.statusCode).toBe(200)

      const routesResponse = await app.inject({
        method: 'GET',
        url: '/api/v1/routes',
        headers: sessionHeaders,
      })
      expect(routesResponse.statusCode).toBe(200)
      const seededRoutes = routesResponse.json().routes as Array<{ id: string }>
      const routeIds = ['pituba', 'candeal']
      expect(seededRoutes.some((route) => route.id === routeIds[0])).toBe(true)

      const delivererName = `Integration ${randomUUID()}`
      const createDelivererResponse = await app.inject({
        method: 'POST',
        url: '/api/v1/deliverers',
        headers: sessionHeaders,
        payload: { name: delivererName },
      })
      expect(createDelivererResponse.statusCode).toBe(201)
      const delivererId = (createDelivererResponse.json() as { deliverer: { id: string } }).deliverer.id

      const invalidEarlyEntry = await app.inject({
        method: 'POST',
        url: `/api/v1/deliverers/${delivererId}/trips`,
        headers: sessionHeaders,
        payload: { routeIds: ['pituba'], shift: 'afternoon', earlyEntry: true },
      })
      expect(invalidEarlyEntry.statusCode).toBe(422)

      const saveDraftResponse = await app.inject({
        method: 'PUT',
        url: `/api/v1/deliverers/${delivererId}/draft`,
        headers: sessionHeaders,
        payload: { routeIds },
      })
      expect(saveDraftResponse.statusCode).toBe(200)
      const savedDraftResponse = await app.inject({
        method: 'GET',
        url: `/api/v1/deliverers/${delivererId}/draft`,
        headers: sessionHeaders,
      })
      expect(savedDraftResponse.json().routeIds).toEqual(routeIds)

      const firstTripResponse = await app.inject({
        method: 'POST',
        url: `/api/v1/deliverers/${delivererId}/trips`,
        headers: sessionHeaders,
        payload: { routeIds, shift: 'night', earlyEntry: true },
      })
      expect(firstTripResponse.statusCode).toBe(201)
      expect(firstTripResponse.json().trip).toMatchObject({
        valueCents: 1700,
        allowanceApplied: true,
        earlyEntryBonusApplied: true,
      })
      const clearedDraftResponse = await app.inject({
        method: 'GET',
        url: `/api/v1/deliverers/${delivererId}/draft`,
        headers: sessionHeaders,
      })
      expect(clearedDraftResponse.json().routeIds).toEqual([])

      const secondTripResponse = await app.inject({
        method: 'POST',
        url: `/api/v1/deliverers/${delivererId}/trips`,
        headers: sessionHeaders,
        payload: { routeIds: ['pituba'], shift: 'night', earlyEntry: true },
      })
      expect(secondTripResponse.statusCode).toBe(201)
      expect(secondTripResponse.json().trip.allowanceApplied).toBe(false)
      expect(secondTripResponse.json().trip.earlyEntryBonusApplied).toBe(false)

      const afternoonTripResponse = await app.inject({
        method: 'POST',
        url: `/api/v1/deliverers/${delivererId}/trips`,
        headers: sessionHeaders,
        payload: { routeIds: ['pituba'], shift: 'afternoon' },
      })
      expect(afternoonTripResponse.statusCode).toBe(201)
      expect(afternoonTripResponse.json().trip.allowanceApplied).toBe(true)

      const reportResponse = await app.inject({
        method: 'GET',
        url: `/api/v1/reports?period=day&date=${getBusinessDate(new Date(), config.businessTimeZone)}&delivererId=${delivererId}`,
        headers: sessionHeaders,
      })
      expect(reportResponse.statusCode).toBe(200)
      expect(reportResponse.json().totals).toMatchObject({
        orders: 4,
        trips: 3,
        variableValueCents: 3300,
        allowanceCents: 7000,
        earlyEntryBonusCents: 1000,
        totalValueCents: 11300,
      })
      expect(reportResponse.json().deliverers[0].shifts).toMatchObject({
        afternoon: { trips: 1, allowanceCents: 3500, totalValueCents: 4300 },
        night: { trips: 2, allowanceCents: 3500, earlyEntryBonusCents: 1000, totalValueCents: 7000 },
      })

      const dayDetailsUrl =
        `/api/v1/reports/day-details?date=${getBusinessDate(new Date(), config.businessTimeZone)}&delivererId=${delivererId}`
      const dayDetailsResponse = await app.inject({ method: 'GET', url: dayDetailsUrl, headers: sessionHeaders })
      expect(dayDetailsResponse.statusCode).toBe(200)
      const dayDetails = dayDetailsResponse.json() as {
        trips: Array<{
          id: string
          delivererId: string
          date: string
          shift: string
          routes: Array<{ id: string; valueCents: number }>
        }>
        allowances: Array<{ id: string; delivererId: string; date: string; shift: string; valueCents: number; earlyEntry: boolean }>
      }
      expect(dayDetails.trips).toHaveLength(3)
      expect(dayDetails.allowances).toHaveLength(2)

      const firstNightTrip = dayDetails.trips.find((trip) => trip.shift === 'night')
      if (!firstNightTrip) throw new Error('Expected a night shift trip in the integration report.')
      const editedTripResponse = await app.inject({
        method: 'PATCH',
        url: `/api/v1/reports/trips/${firstNightTrip.id}`,
        headers: sessionHeaders,
        payload: {
          delivererId,
          date: firstNightTrip.date,
          shift: 'night',
          routes: firstNightTrip.routes.map((route, index) => ({
            id: route.id,
            valueCents: route.valueCents + (index === 0 ? 100 : 0),
          })),
        },
      })
      expect(editedTripResponse.statusCode).toBe(200)

      const otherNightTrip = dayDetails.trips.find((trip) => trip.shift === 'night' && trip.id !== firstNightTrip.id)
      if (!otherNightTrip) throw new Error('Expected a second night shift trip in the integration report.')
      const deleteTripResponse = await app.inject({
        method: 'DELETE',
        url: `/api/v1/reports/trips/${otherNightTrip.id}`,
        headers: sessionHeaders,
      })
      expect(deleteTripResponse.statusCode).toBe(204)

      const nightAllowance = dayDetails.allowances.find((allowance) => allowance.shift === 'night')
      if (!nightAllowance) throw new Error('Expected a night shift allowance in the integration report.')
      const editedAllowanceResponse = await app.inject({
        method: 'PATCH',
        url: `/api/v1/reports/allowances/${nightAllowance.id}`,
        headers: sessionHeaders,
        payload: {
          delivererId,
          date: nightAllowance.date,
          shift: 'night',
          valueCents: 3600,
          earlyEntry: true,
        },
      })
      expect(editedAllowanceResponse.statusCode).toBe(200)

      const afterEditsReport = await app.inject({
        method: 'GET',
        url: `/api/v1/reports?period=day&date=${getBusinessDate(new Date(), config.businessTimeZone)}&delivererId=${delivererId}`,
        headers: sessionHeaders,
      })
      expect(afterEditsReport.json().totals.totalValueCents).toBe(10700)

      const deleteAllowanceResponse = await app.inject({
        method: 'DELETE',
        url: `/api/v1/reports/allowances/${nightAllowance.id}`,
        headers: sessionHeaders,
      })
      expect(deleteAllowanceResponse.statusCode).toBe(204)
      const afterAllowanceDelete = await app.inject({
        method: 'GET',
        url: `/api/v1/reports?period=day&date=${getBusinessDate(new Date(), config.businessTimeZone)}&delivererId=${delivererId}`,
        headers: sessionHeaders,
      })
      expect(afterAllowanceDelete.json().totals.totalValueCents).toBe(6100)

      const renamed = await app.inject({
        method: 'PATCH',
        url: `/api/v1/deliverers/${delivererId}`,
        headers: sessionHeaders,
        payload: { name: `${delivererName} Atualizado` },
      })
      expect(renamed.statusCode).toBe(200)

      const deactivated = await app.inject({
        method: 'PATCH',
        url: `/api/v1/deliverers/${delivererId}`,
        headers: sessionHeaders,
        payload: { active: false },
      })
      expect(deactivated.statusCode).toBe(200)
      const inactiveDeliverers = await app.inject({
        method: 'GET',
        url: '/api/v1/deliverers?includeInactive=true',
        headers: sessionHeaders,
      })
      expect(inactiveDeliverers.json().deliverers).toContainEqual(
        expect.objectContaining({ id: delivererId, active: false }),
      )

      const rejectedTrip = await app.inject({
        method: 'POST',
        url: `/api/v1/deliverers/${delivererId}/trips`,
        headers: sessionHeaders,
        payload: { routeIds: ['pituba'] },
      })
      expect(rejectedTrip.statusCode).toBe(404)

      const historicalReport = await app.inject({
        method: 'GET',
        url: `/api/v1/reports?period=day&date=${getBusinessDate(new Date(), config.businessTimeZone)}&delivererId=${delivererId}`,
        headers: sessionHeaders,
      })
      expect(historicalReport.statusCode).toBe(200)
      expect(historicalReport.json().totals.totalValueCents).toBe(6100)

      const logoutResponse = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/logout',
        headers: sessionHeaders,
      })
      expect(logoutResponse.statusCode).toBe(204)
      const logoutCookieHeader = logoutResponse.headers['set-cookie']
      const logoutCookieValue = Array.isArray(logoutCookieHeader) ? logoutCookieHeader.join('; ') : logoutCookieHeader ?? ''
      expect(logoutCookieValue).toContain('Max-Age=0')

      const revokedSessionResponse = await app.inject({
        method: 'GET',
        url: '/api/v1/auth/session',
        headers: sessionHeaders,
      })
      expect(revokedSessionResponse.statusCode).toBe(401)
    } finally {
      await app?.close()
      connection?.release()
      await pool.end()
    }
  })
})
