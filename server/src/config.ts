
import 'dotenv/config'

export type AppConfig = {
  nodeEnv: string
  host: string
  port: number
  businessTimeZone: string
  allowedOrigins: string[]
  database: {
    host: string
    port: number
    user: string
    password: string
    name: string
    ssl: boolean
  }
}

function requiredValue(name: string) {
  const value = process.env[name]?.trim()
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`)
  }
  return value
}

function readPort(name: string, defaultValue: string) {
  const value = Number(process.env[name] ?? defaultValue)
  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    throw new Error(`${name} must be a valid TCP port.`)
  }
  return value
}

function readBoolean(name: string, defaultValue: boolean) {
  const value = process.env[name]
  if (value === undefined) {
    return defaultValue
  }
  if (value === 'true') {
    return true
  }
  if (value === 'false') {
    return false
  }
  throw new Error(`${name} must be "true" or "false".`)
}

export function loadConfig(): AppConfig {
  const nodeEnv = process.env.NODE_ENV?.trim() || 'development'
  const businessTimeZone = process.env.BUSINESS_TIME_ZONE?.trim() || 'America/Bahia'

  try {
    new Intl.DateTimeFormat('en-US', { timeZone: businessTimeZone })
  } catch {
    throw new Error('BUSINESS_TIME_ZONE must be a valid IANA time zone.')
  }

  const allowedOrigins = requiredValue('ALLOWED_ORIGINS')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)

  if (allowedOrigins.length === 0 || allowedOrigins.includes('*')) {
    throw new Error('ALLOWED_ORIGINS must contain explicit origins and cannot include "*".')
  }

  const databaseHost = requiredValue('DATABASE_HOST')
  const databaseSslSetting = process.env.DATABASE_SSL
  const ssl = readBoolean('DATABASE_SSL', false)
  const password = process.env.DATABASE_PASSWORD ?? ''
  const databaseName = requiredValue('DATABASE_NAME')

  if (nodeEnv === 'development' && databaseName !== 'gestao_motoboy_dev') {
    throw new Error('DATABASE_NAME must be "gestao_motoboy_dev" in development.')
  }

  if (nodeEnv === 'production') {
    if (databaseName !== 'railway') {
      throw new Error('DATABASE_NAME must be "railway" in production.')
    }
    if (databaseSslSetting === undefined) {
      throw new Error('DATABASE_SSL must be explicitly set in production.')
    }
    if (!ssl && !databaseHost.toLowerCase().endsWith('.railway.internal')) {
      throw new Error('DATABASE_SSL must be set to "true" for external production database connections.')
    }
    if (!password) {
      throw new Error('DATABASE_PASSWORD must not be empty in production.')
    }
  }

  return {
    nodeEnv,
    host: process.env.HOST?.trim() || '127.0.0.1',
    port: readPort('PORT', '3000'),
    businessTimeZone,
    allowedOrigins,
    database: {
      host: databaseHost,
      port: readPort('DATABASE_PORT', '3306'),
      user: requiredValue('DATABASE_USER'),
      password,
      name: databaseName,
      ssl,
    },
  }
}
