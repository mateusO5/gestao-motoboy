import { randomBytes, randomUUID } from 'node:crypto'

import type { FastifyInstance } from 'fastify'
import type { Pool, RowDataPacket } from 'mysql2/promise'

import { AppError } from '../errors.js'
import { registerAuthentication } from '../plugins/authentication.js'
import { clearSessionCookie, createSessionCookie } from '../security/session-cookie.js'
import { createSessionToken } from '../security/session-token.js'
import { hashPassword, verifyPassword } from '../security/password.js'

const loginSchema = {
  body: {
    type: 'object',
    additionalProperties: false,
    required: ['login', 'password'],
    properties: {
      login: { type: 'string', minLength: 3, maxLength: 100 },
      password: { type: 'string', minLength: 1, maxLength: 256 },
    },
  },
} as const

type LoginBody = { login: string; password: string }

const dummyPasswordHash = hashPassword(randomBytes(32).toString('base64url'))

interface AdminCredentialRow extends RowDataPacket {
  id: string
  login: string
  password_hash: string
}

interface SessionExpiryRow extends RowDataPacket {
  expiresAt: string
}

export async function registerAuthRoutes(fastify: FastifyInstance, pool: Pool, secureCookies: boolean) {
  await registerAuthentication(fastify, pool)

  fastify.post<{ Body: LoginBody }>(
    '/auth/login',
    {
      schema: loginSchema,
      config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const login = request.body.login.trim()
      const [rows] = await pool.execute<AdminCredentialRow[]>(
        `SELECT id, login, password_hash
         FROM admins
         WHERE login = ? AND active = TRUE
         LIMIT 1`,
        [login],
      )
      const admin = rows[0]
      const passwordHash = admin?.password_hash ?? (await dummyPasswordHash)
      const validPassword = await verifyPassword(request.body.password, passwordHash)

      if (!admin || !validPassword) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Login ou senha inválidos.')
      }

      const { token, tokenHash } = createSessionToken()
      const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000)
      const sessionId = randomUUID()
      await pool.execute(
        `INSERT INTO admin_sessions (id, admin_id, token_hash, expires_at, created_at)
         VALUES (?, ?, ?, ?, UTC_TIMESTAMP(3))`,
        [sessionId, admin.id, tokenHash, expiresAt],
      )

      reply.header('Set-Cookie', createSessionCookie(token, expiresAt, secureCookies))
      return reply.send({
        admin: { id: admin.id, login: admin.login },
        expiresAt: expiresAt.toISOString(),
      })
    },
  )

  fastify.get(
    '/auth/session',
    { preHandler: fastify.authenticate },
    async (request) => {
      const [rows] = await pool.execute<SessionExpiryRow[]>(
        `SELECT DATE_FORMAT(expires_at, '%Y-%m-%dT%H:%i:%s.000Z') AS expiresAt
         FROM admin_sessions
         WHERE id = ?`,
        [request.sessionId],
      )

      return {
        admin: request.admin,
        expiresAt: rows[0]?.expiresAt,
      }
    },
  )

  fastify.post(
    '/auth/logout',
    { preHandler: fastify.authenticate },
    async (request, reply) => {
      await pool.execute(
        'UPDATE admin_sessions SET revoked_at = UTC_TIMESTAMP(3) WHERE id = ? AND revoked_at IS NULL',
        [request.sessionId],
      )
      reply.header('Set-Cookie', clearSessionCookie(secureCookies))
      return reply.code(204).send()
    },
  )
}
