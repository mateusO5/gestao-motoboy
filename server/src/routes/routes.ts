import type { FastifyInstance } from 'fastify'
import type { Pool, RowDataPacket } from 'mysql2/promise'

interface RouteRow extends RowDataPacket {
  id: string
  name: string
  valueCents: number | string
  priorityOrder: number | null
}

export async function registerRouteRoutes(fastify: FastifyInstance, pool: Pool) {
  fastify.get(
    '/routes',
    { preHandler: fastify.authenticate },
    async () => {
      const [routes] = await pool.query<RouteRow[]>(
        `SELECT id, name, value_cents AS valueCents, priority_order AS priorityOrder
         FROM routes
         WHERE active = TRUE
         ORDER BY priority_order IS NULL, priority_order, name`,
      )
      return { routes: routes.map((route) => ({ ...route, valueCents: Number(route.valueCents) })) }
    },
  )
}
