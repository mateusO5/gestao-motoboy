import { createHash } from 'node:crypto'

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { Pool, RowDataPacket } from 'mysql2/promise'

import { AppError } from '../errors.js'
import { readSessionCookie } from '../security/session-cookie.js'

export type AdminIdentity = {
  id: string
  login: string
}

interface AdminSessionRow extends RowDataPacket, AdminIdentity {
  sessionId: string
}

declare module 'fastify' {
  interface FastifyRequest {
    admin: AdminIdentity | null
    sessionId: string | null
  }
}

export function getBearerToken(request: FastifyRequest) {
  const authorization = request.headers.authorization
  if (!authorization) {
    return undefined
  }

  const match = /^Bearer ([A-Za-z0-9_-]{40,64})$/.exec(authorization)
  return match?.[1]
}

export async function registerAuthentication(fastify: FastifyInstance, pool: Pool) {
  fastify.decorateRequest('admin', null)
  fastify.decorateRequest('sessionId', null)

  fastify.decorate('authenticate', async (request: FastifyRequest, _reply: FastifyReply) => {
    const cookieToken = readSessionCookie(request.headers.cookie)
    const token = cookieToken ?? getBearerToken(request)
    if (!token) {
      throw new AppError(401, 'UNAUTHENTICATED', 'É necessário autenticar para acessar este recurso.')
    }

    if (
      cookieToken &&
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method) &&
      request.headers['x-requested-with'] !== 'XMLHttpRequest'
    ) {
      throw new AppError(403, 'CSRF_PROTECTION_FAILED', 'A solicitação não passou pela validação de segurança.')
    }

    const tokenHash = createHash('sha256').update(token).digest('hex')
    const [rows] = await pool.execute<AdminSessionRow[]>(
      `SELECT admins.id, admins.login, admin_sessions.id AS sessionId
       FROM admin_sessions
       INNER JOIN admins ON admins.id = admin_sessions.admin_id
       WHERE admin_sessions.token_hash = ?
         AND admin_sessions.revoked_at IS NULL
         AND admin_sessions.expires_at > UTC_TIMESTAMP(3)
         AND admins.active = TRUE
       LIMIT 1`,
      [tokenHash],
    )
    const session = rows[0]
    if (!session) {
      throw new AppError(401, 'UNAUTHENTICATED', 'A sessão expirou ou não é válida.')
    }

    request.admin = { id: session.id, login: session.login }
    request.sessionId = session.sessionId
  })
}

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>
  }
}
