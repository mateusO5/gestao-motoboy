import Fastify, { type FastifyInstance } from 'fastify'
import type { Pool } from 'mysql2/promise'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { registerDelivererRoutes } from './deliverers.js'

const deliverers = new Map([
  ['deliverer-a', { id: 'deliverer-a', name: 'Entregador A', active: true, daily_allowance_cents: 5000 }],
  ['deliverer-b', { id: 'deliverer-b', name: 'Entregador B', active: true, daily_allowance_cents: 5000 }],
])
const activeRouteIds = new Set(['pituba', 'candeal'])

function createRouteApp() {
  const drafts = new Map<string, string[]>()
  const execute = vi.fn(async (sql: string, values: unknown[] = []) => {
    if (sql.includes('FROM deliverers')) {
      const deliverer = deliverers.get(String(values[0]))
      return [deliverer ? [deliverer] : [], []] as const
    }

    if (sql.includes('SELECT id FROM routes')) {
      const routeIds = values.map(String).filter((routeId) => activeRouteIds.has(routeId))
      return [routeIds.map((id) => ({ id })), []] as const
    }

    if (sql.includes('SELECT route_ids FROM deliverer_drafts')) {
      const routeIds = drafts.get(String(values[0]))
      return [routeIds ? [{ route_ids: JSON.stringify(routeIds) }] : [], []] as const
    }

    if (sql.includes('INSERT INTO deliverer_drafts')) {
      drafts.set(String(values[0]), JSON.parse(String(values[1])) as string[])
      return [{ affectedRows: 1 }, []] as const
    }

    throw new Error(`Unexpected SQL in route test: ${sql}`)
  })

  const pool = { execute } as unknown as Pool
  const app = Fastify()
  app.decorate('authenticate', async () => {})
  const ready = registerDelivererRoutes(app, pool, { businessTimeZone: 'America/Bahia' })

  return { app, drafts, ready }
}

describe('deliverer route drafts', () => {
  const apps: FastifyInstance[] = []

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()))
  })

  it('saves routeIds-only drafts and keeps them isolated per deliverer', async () => {
    const { app, drafts, ready } = createRouteApp()
    apps.push(app)
    await ready

    const savedA = await app.inject({
      method: 'PUT',
      url: '/deliverers/deliverer-a/draft',
      payload: { routeIds: ['pituba', 'pituba'] },
    })
    const savedB = await app.inject({
      method: 'PUT',
      url: '/deliverers/deliverer-b/draft',
      payload: { routeIds: ['candeal'] },
    })
    const loadedA = await app.inject({ method: 'GET', url: '/deliverers/deliverer-a/draft' })
    const loadedB = await app.inject({ method: 'GET', url: '/deliverers/deliverer-b/draft' })

    expect(savedA.statusCode).toBe(200)
    expect(savedA.json()).toEqual({ routeIds: ['pituba', 'pituba'] })
    expect(savedB.statusCode).toBe(200)
    expect(loadedA.json()).toEqual({ routeIds: ['pituba', 'pituba'] })
    expect(loadedB.json()).toEqual({ routeIds: ['candeal'] })
    expect(drafts).toEqual(new Map([
      ['deliverer-a', ['pituba', 'pituba']],
      ['deliverer-b', ['candeal']],
    ]))
  })

  it('rejects invalid draft data and still requires a shift when registering a trip', async () => {
    const { app, ready } = createRouteApp()
    apps.push(app)
    await ready

    const invalidShape = await app.inject({
      method: 'PUT',
      url: '/deliverers/deliverer-a/draft',
      payload: { routeIds: [{ id: 'pituba' }] },
    })
    const invalidRoute = await app.inject({
      method: 'PUT',
      url: '/deliverers/deliverer-a/draft',
      payload: { routeIds: ['missing-route'] },
    })
    const invalidTrip = await app.inject({
      method: 'POST',
      url: '/deliverers/deliverer-a/trips',
      payload: { routeIds: ['pituba'] },
    })

    expect(invalidShape.statusCode).toBe(400)
    expect(invalidRoute.statusCode).toBe(422)
    expect(invalidTrip.statusCode).toBe(400)
  })
})
