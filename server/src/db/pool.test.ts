import mysql from 'mysql2/promise'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { AppConfig } from '../config.js'
import { createDatabasePool } from './pool.js'

vi.mock('mysql2/promise', () => ({
  default: {
    createPool: vi.fn(),
  },
}))

const databaseConfig: AppConfig['database'] = {
  host: 'mysql.example.com',
  port: 3306,
  user: 'app',
  password: 'test-password',
  name: 'railway',
  ssl: false,
}

describe('MySQL pool TLS configuration', () => {
  const createPool = vi.mocked(mysql.createPool)

  beforeEach(() => {
    createPool.mockClear()
  })

  it('omits TLS options when SSL is disabled', () => {
    createDatabasePool({ ...databaseConfig, ssl: false })

    expect(createPool).toHaveBeenCalledWith(
      expect.not.objectContaining({ ssl: expect.anything() }),
    )
  })

  it('requires certificate validation when SSL is enabled', () => {
    createDatabasePool({ ...databaseConfig, ssl: true })

    expect(createPool).toHaveBeenCalledWith(
      expect.objectContaining({ ssl: { rejectUnauthorized: true } }),
    )
  })
})
