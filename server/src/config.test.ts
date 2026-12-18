import { afterEach, describe, expect, it, vi } from 'vitest'

import { loadConfig } from './config.js'

function setDatabaseEnvironment() {
  vi.stubEnv('NODE_ENV', 'test')
  vi.stubEnv('DATABASE_HOST', 'localhost')
  vi.stubEnv('DATABASE_PORT', '3306')
  vi.stubEnv('DATABASE_USER', 'app')
  vi.stubEnv('DATABASE_PASSWORD', '')
  vi.stubEnv('DATABASE_NAME', 'gestao_motoboy_dev')
  vi.stubEnv('DATABASE_SSL', 'false')
  vi.stubEnv('ALLOWED_ORIGINS', 'http://localhost:5173')
}

function setProductionEnvironment(host = 'mysql.external.example') {
  setDatabaseEnvironment()
  vi.stubEnv('NODE_ENV', 'production')
  vi.stubEnv('DATABASE_HOST', host)
  vi.stubEnv('DATABASE_PASSWORD', 'test-password')
  vi.stubEnv('DATABASE_NAME', 'railway')
  vi.stubEnv('DATABASE_SSL', 'true')
  vi.stubEnv('ALLOWED_ORIGINS', 'https://desktop.example')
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
      database: { host: 'localhost', name: 'gestao_motoboy_dev', ssl: false },
    })
  })

  it('requires the isolated development schema in development', () => {
    setDatabaseEnvironment()
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('DATABASE_NAME', 'gestao_motoboy')

    expect(() => loadConfig()).toThrow('DATABASE_NAME must be "gestao_motoboy_dev"')

    vi.stubEnv('DATABASE_NAME', 'gestao_motoboy_dev')
    expect(loadConfig().database).toMatchObject({ name: 'gestao_motoboy_dev', ssl: false })
  })

  it('requires the Railway schema in production', () => {
    setProductionEnvironment()
    vi.stubEnv('DATABASE_NAME', '')
    expect(() => loadConfig()).toThrow('Missing required environment variable: DATABASE_NAME')

    setProductionEnvironment()
    vi.stubEnv('DATABASE_NAME', 'gestao_motoboy_dev')
    expect(() => loadConfig()).toThrow('DATABASE_NAME must be "railway" in production.')
  })

  it('allows disabled SSL for the private Railway database host', () => {
    setProductionEnvironment('mysql.railway.internal')
    vi.stubEnv('DATABASE_SSL', 'false')

    expect(loadConfig().database).toMatchObject({
      host: 'mysql.railway.internal',
      name: 'railway',
      ssl: false,
    })
  })

  it('requires an explicit DATABASE_SSL setting in production', () => {
    setProductionEnvironment()
    vi.stubEnv('DATABASE_SSL', undefined)
    expect(() => loadConfig()).toThrow('DATABASE_SSL must be explicitly set in production.')
  })

  it('rejects external production database connections without SSL', () => {
    setProductionEnvironment()
    vi.stubEnv('DATABASE_SSL', 'false')

    expect(() => loadConfig()).toThrow('DATABASE_SSL must be set to "true" for external production database connections.')
  })

  it('accepts external production database connections with SSL', () => {
    setProductionEnvironment()

    expect(loadConfig().database).toMatchObject({
      host: 'mysql.external.example',
      name: 'railway',
      ssl: true,
    })
  })

  it('does not treat a lookalike external hostname as a private Railway host', () => {
    setProductionEnvironment('mysql.railway.internal.example.com')
    vi.stubEnv('DATABASE_SSL', 'false')

    expect(() => loadConfig()).toThrow('DATABASE_SSL must be set to "true" for external production database connections.')
  })

  it('requires a database password in production', () => {
    setProductionEnvironment()
    vi.stubEnv('DATABASE_PASSWORD', '')

    expect(() => loadConfig()).toThrow('DATABASE_PASSWORD must not be empty in production.')
  })

  it('rejects wildcard CORS', () => {
    setDatabaseEnvironment()
    vi.stubEnv('ALLOWED_ORIGINS', '*')
    expect(() => loadConfig()).toThrow('cannot include "*"')
  })

  it('rejects invalid business timezones', () => {
    setDatabaseEnvironment()
    vi.stubEnv('BUSINESS_TIME_ZONE', 'not-a-time-zone')
    expect(() => loadConfig()).toThrow('BUSINESS_TIME_ZONE must be a valid IANA time zone.')
  })
})
