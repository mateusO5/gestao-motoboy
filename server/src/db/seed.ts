import type { Pool, PoolConnection } from 'mysql2/promise'
import { fileURLToPath } from 'node:url'

import { INITIAL_ROUTES } from '../../../shared/routes.js'
import { loadConfig } from '../config.js'
import { createDatabasePool } from './pool.js'

export const INITIAL_DELIVERERS = [
  { id: 'driver-mateus', name: 'Mateus' },
  { id: 'driver-joao-vitor', name: 'João Vitor' },
  { id: 'driver-diego', name: 'Diego' },
  { id: 'driver-pedro', name: 'Pedro' },
  { id: 'driver-convidado', name: 'Convidado' },
]

function formatUtcDate(date: Date) {
  return date.toISOString().slice(0, 23).replace('T', ' ')
}

export async function seedDatabase(connection: PoolConnection | Pool) {
  const timestamp = formatUtcDate(new Date())

  for (const route of INITIAL_ROUTES) {
    await connection.execute(
      `INSERT IGNORE INTO routes
        (id, name, value_cents, priority_order, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, TRUE, ?, ?)`,
      [route.id, route.name, route.valueCents, route.priorityOrder, timestamp, timestamp],
    )
  }

  for (const deliverer of INITIAL_DELIVERERS) {
    await connection.execute(
      `INSERT IGNORE INTO deliverers (id, name, active, created_at, updated_at)
       VALUES (?, ?, TRUE, ?, ?)`,
      [deliverer.id, deliverer.name, timestamp, timestamp],
    )
  }
}

async function main() {
  const config = loadConfig()
  const pool = createDatabasePool(config.database)

  try {
    const connection = await pool.getConnection()
    let transactionStarted = false
    try {
      await connection.beginTransaction()
      transactionStarted = true
      await seedDatabase(connection)
      await connection.commit()
      transactionStarted = false
      console.info(`Seeded ${INITIAL_ROUTES.length} routes and ${INITIAL_DELIVERERS.length} initial deliverers.`)
    } catch (error) {
      if (transactionStarted) {
        await connection.rollback()
      }
      throw error
    } finally {
      connection.release()
    }
  } finally {
    await pool.end()
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error: unknown) => {
    console.error('Database seed failed.', error)
    process.exitCode = 1
  })
}
