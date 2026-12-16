import { afterEach, describe, expect, it, vi } from 'vitest'

import { loadConfig } from './config.js'

function setDatabaseEnvironment() {
  vi.stubEnv('DATABASE_HOST', 'localhost')
  vi.stubEnv('DATABASE_PORT', '3306')
  vi.stubEnv('DATABASE_USER', 'app')
  vi.stubEnv('DATABASE_PASSWORD', '')
  vi.stubEnv('DATABASE_NAME', 'gestao_motoboy')
  vi.stubEnv('DATABASE_SSL', 'false')
  vi.stubEnv('ALLOWED_ORIGINS', 'http://localhost:5173')
}

describe('API configuration', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('loads required database and explicit origin settings', () => {
    setDatabaseEnvironment()

    expect(loadConfig()).toMatchObject({
      businessTimeZone: 'America/Bahia',
      allowedOrigins: ['http://localhost:5173'],
      database: { host: 'localhost', name: 'gestao_motoboy', ssl: false },
    })
  })

  it('requires the isolated development schema in development', () => {
    setDatabaseEnvironment()
    vi.stubEnv('NODE_ENV', 'development')

    expect(() => loadConfig()).toThrow('DATABASE_NAME must be "gestao_motoboy_dev"')

    vi.stubEnv('DATABASE_NAME', 'gestao_motoboy_dev')
    expect(loadConfig().database.name).toBe('gestao_motoboy_dev')
  })

  it('rejects wildcard CORS and unsafe production database settings', () => {
    setDatabaseEnvironment()
    vi.stubEnv('ALLOWED_ORIGINS', '*')
    expect(() => loadConfig()).toThrow('cannot include "*"')

    vi.stubEnv('ALLOWED_ORIGINS', 'https://desktop.example')
    vi.stubEnv('NODE_ENV', 'production')
    expect(() => loadConfig()).toThrow('DATABASE_SSL must be true in production.')

    vi.stubEnv('DATABASE_SSL', 'true')
    expect(() => loadConfig()).toThrow('DATABASE_PASSWORD must not be empty in production.')
  })

  it('rejects invalid business timezones', () => {
    setDatabaseEnvironment()
    vi.stubEnv('BUSINESS_TIME_ZONE', 'not-a-time-zone')
    expect(() => loadConfig()).toThrow('BUSINESS_TIME_ZONE must be a valid IANA time zone.')
  })
})
