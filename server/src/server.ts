import { fileURLToPath } from 'node:url'
import type { FastifyInstance } from 'fastify'

import { buildApp } from './app.js'
import { loadConfig } from './config.js'
import { createDatabasePool } from './db/pool.js'

async function startServer() {
  const config = loadConfig()
  const pool = createDatabasePool(config.database)
  let app: FastifyInstance | undefined

  try {
    app = await buildApp(config, pool)
    await pool.query('SELECT 1')
    await app.listen({ host: config.host, port: config.port })
    app.log.info({ host: config.host, port: config.port }, 'API server started.')
  } catch (error) {
    if (app) {
      app.log.error({ err: error }, 'API server startup failed.')
      await app.close()
    } else {
      console.error('API application setup failed.', error)
    }
    await pool.end()
    throw error
  }

  const server = app
  const shutdown = async (signal: string) => {
    server.log.info({ signal }, 'API server shutting down.')
    try {
      await server.close()
    } finally {
      await pool.end()
    }
  }

  process.once('SIGINT', () => void shutdown('SIGINT'))
  process.once('SIGTERM', () => void shutdown('SIGTERM'))
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  startServer().catch((error: unknown) => {
    console.error('API server stopped before listening.', error)
    process.exitCode = 1
  })
}
