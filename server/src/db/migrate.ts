import { readdir, readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import type { PoolConnection, RowDataPacket } from 'mysql2/promise'

import { loadConfig } from '../config.js'
import { createDatabasePool } from './pool.js'

const migrationDirectory = resolve(process.cwd(), 'db', 'migrations')
const lockName = 'gestao_motoboy_schema_migrations'

interface LockRow extends RowDataPacket {
  acquired: number | string | null
}

interface MigrationRow extends RowDataPacket {
  migration_name: string
}

export async function runMigrations(
  connection: PoolConnection,
  migrationsDirectory = migrationDirectory,
) {
  await connection.query(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
      migration_name VARCHAR(255) NOT NULL PRIMARY KEY,
      applied_at DATETIME(3) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  )

  const [lockRows] = await connection.query<LockRow[]>('SELECT GET_LOCK(?, 30) AS acquired', [lockName])
  if (Number(lockRows[0]?.acquired) !== 1) {
    throw new Error('Could not acquire the database migration lock.')
  }

  try {
    const [appliedRows] = await connection.query<MigrationRow[]>('SELECT migration_name FROM schema_migrations')
    const appliedNames = new Set(appliedRows.map((row) => row.migration_name))
    const migrationFiles = (await readdir(migrationsDirectory))
      .filter((name) => /^\d+_[a-z0-9_-]+\.sql$/.test(name))
      .sort()

    for (const migrationName of migrationFiles) {
      if (appliedNames.has(migrationName)) {
        continue
      }

      const contents = await readFile(join(migrationsDirectory, migrationName), 'utf8')
      const statements = contents
        .split(';')
        .map((statement) => statement.trim())
        .filter(Boolean)

      for (const statement of statements) {
        await connection.query(statement)
      }

      await connection.execute('INSERT INTO schema_migrations (migration_name, applied_at) VALUES (?, ?)', [
        migrationName,
        new Date(),
      ])
    }

    return migrationFiles.filter((migrationName) => !appliedNames.has(migrationName))
  } finally {
    await connection.query('SELECT RELEASE_LOCK(?)', [lockName])
  }
}

async function main() {
  const config = loadConfig()
  const pool = createDatabasePool(config.database)

  try {
    const connection = await pool.getConnection()
    try {
      const appliedMigrations = await runMigrations(connection)
      if (appliedMigrations.length === 0) {
        console.info('Database schema is already up to date.')
      } else {
        console.info(`Applied migrations: ${appliedMigrations.join(', ')}`)
      }
    } finally {
      connection.release()
    }
  } finally {
    await pool.end()
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error: unknown) => {
    console.error('Database migrations failed.', error)
    process.exitCode = 1
  })
}
