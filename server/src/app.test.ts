import { createPool } from 'mysql2/promise'
import { afterEach, describe, expect, it } from 'vitest'

import { buildApp } from './app.js'
import type { AppConfig } from './config.js'

const config: AppConfig = {
  nodeEnv: 'test',
  host: '127.0.0.1',
  port: 3000,
  businessTimeZone: 'America/Bahia',
  allowedOrigins: ['http://localhost:5173'],
  database: {
    host: '127.0.0.1',
    port: 1,
    user: 'test',
    password: '',
    name: 'gestao_motoboy_test',
    ssl: false,
  },
}

describe('API request handling', () => {
  const resources: Array<{ app: Awaited<ReturnType<typeof buildApp>>; closePool: () => Promise<void> }> = []

  afterEach(async () => {
    await Promise.all(
      resources.splice(0).map(async ({ app, closePool }) => {
        await app.close()
        await closePool()
      }),
    )
  })

  async function createTestApp() {
    const pool = createPool({
      host: config.database.host,
      port: config.database.port,
      user: config.database.user,
      password: config.database.password,
      database: config.database.name,
      connectTimeout: 100,
      connectionLimit: 1,
    })
    const app = await buildApp(config, pool)
    resources.push({ app, closePool: () => pool.end() })
    return app
  }

  it('rejects protected requests without a session and uses the documented error shape', async () => {
    const app = await createTestApp()
    const response = await app.inject({ method: 'GET', url: '/api/v1/deliverers' })

    expect(response.statusCode).toBe(401)
    expect(response.json()).toMatchObject({
      error: {
        code: 'UNAUTHENTICATED',
        message: expect.any(String),
        requestId: expect.any(String),
      },
    })
  })

  it('requires the CSRF request header for cookie-authenticated mutations', async () => {
    const app = await createTestApp()
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/logout',
      headers: { cookie: `gestao_motoboy_session=${'a'.repeat(43)}` },
    })

    expect(response.statusCode).toBe(403)
    expect(response.json().error.code).toBe('CSRF_PROTECTION_FAILED')
  })

  it('validates login input before reaching the database', async () => {
    const app = await createTestApp()
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { login: 'a', password: '' },
    })

    expect(response.statusCode).toBe(400)
    expect(response.json().error.code).toBe('VALIDATION_ERROR')
  })

  it('reports database connection failures as unavailable', async () => {
    const app = await createTestApp()
    const response = await app.inject({ method: 'GET', url: '/health' })

    expect(response.statusCode).toBe(503)
    expect(response.json()).toEqual({ status: 'unavailable', database: 'unavailable' })
  })

  it('only enables CORS for explicitly configured origins', async () => {
    const app = await createTestApp()
    const allowed = await app.inject({
      method: 'OPTIONS',
      url: '/api/v1/auth/login',
      headers: {
        origin: 'http://localhost:5173',
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'content-type,x-requested-with',
      },
    })
    const rejected = await app.inject({
      method: 'OPTIONS',
      url: '/api/v1/auth/login',
      headers: {
        origin: 'https://unexpected.example',
        'access-control-request-method': 'POST',
      },
    })

    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173')
    expect(allowed.headers['access-control-allow-credentials']).toBe('true')
    expect(allowed.headers['access-control-allow-headers']).toContain('x-requested-with')
    expect(rejected.headers['access-control-allow-origin']).toBeUndefined()
  })
})
