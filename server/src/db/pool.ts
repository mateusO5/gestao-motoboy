import mysql, { type Pool } from 'mysql2/promise'

import type { AppConfig } from '../config.js'

export function createDatabasePool(config: AppConfig['database']): Pool {
  return mysql.createPool({
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    database: config.name,
    charset: 'utf8mb4',
    connectionLimit: 10,
    dateStrings: true,
    timezone: 'Z',
    supportBigNumbers: true,
    bigNumberStrings: true,
    ...(config.ssl ? { ssl: { rejectUnauthorized: true } } : {}),
  })
}
