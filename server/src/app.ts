import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import Fastify, { type FastifyError, type FastifyInstance } from 'fastify'
import type { Pool } from 'mysql2/promise'

import type { AppConfig } from './config.js'
import { AppError } from './errors.js'
import { registerAuthRoutes } from './routes/auth.js'
import { registerDelivererRoutes } from './routes/deliverers.js'
import { registerReportRoutes } from './routes/reports.js'
import { registerRouteRoutes } from './routes/routes.js'

function isValidationError(error: FastifyError) {
  return error.statusCode === 400 && 'validation' in error
}

export async function buildApp(config: AppConfig, pool: Pool): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: config.nodeEnv === 'test' ? 'silent' : config.nodeEnv === 'production' ? 'info' : 'debug',
      redact: {
        paths: ['req.headers.authorization', 'req.headers.cookie', 'req.body.password'],
        censor: '[REDACTED]',
      },
    },
  })

  await app.register(cors, {
    origin: (origin, callback) => callback(null, origin === undefined || config.allowedOrigins.includes(origin)),
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'],
    credentials: true,
  })
  await app.register(rateLimit, { global: false })

  app.addHook('onSend', async (request, reply, payload) => {
    if (request.url.startsWith('/api/v1/')) {
      reply.header('Cache-Control', 'no-store')
    }
    return payload
  })

  app.setErrorHandler((error: FastifyError, request, reply) => {
    if (error instanceof AppError) {
      return reply.code(error.statusCode).send({
        error: { code: error.code, message: error.message, requestId: request.id },
      })
    }

    if (isValidationError(error)) {
      return reply.code(400).send({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Os dados enviados são inválidos.',
          requestId: request.id,
        },
      })
    }

    if (error.statusCode === 429) {
      return reply.code(429).send({
        error: {
          code: 'RATE_LIMITED',
          message: 'Muitas tentativas. Aguarde antes de tentar novamente.',
          requestId: request.id,
        },
      })
    }

    if (error.statusCode === 404) {
      return reply.code(404).send({
        error: {
          code: 'NOT_FOUND',
          message: 'A rota solicitada não foi encontrada.',
          requestId: request.id,
        },
      })
    }

    if (error.statusCode && error.statusCode >= 400 && error.statusCode < 500) {
      return reply.code(error.statusCode).send({
        error: {
          code: 'REQUEST_ERROR',
          message: 'A solicitação não pôde ser processada.',
          requestId: request.id,
        },
      })
    }

    const errorContext = {
      err: error,
      requestId: request.id,
      method: request.method,
      url: request.url.split('?')[0],
    }
    if (config.nodeEnv === 'development') {
      request.log.error({
        ...errorContext,
        errorName: error.name,
        errorMessage: error.message,
        errorStack: error.stack,
      }, 'Unhandled API request failed.')
    } else {
      request.log.error(errorContext, 'Request failed.')
    }
    return reply.code(500).send({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Ocorreu um erro interno. Tente novamente mais tarde.',
        requestId: request.id,
      },
    })
  })

  app.get('/health', async (_request, reply) => {
    try {
      await pool.query('SELECT 1')
      return { status: 'ok', database: 'ok' }
    } catch (error) {
      app.log.error({ err: error }, 'Health check database query failed.')
      return reply.code(503).send({ status: 'unavailable', database: 'unavailable' })
    }
  })

  await app.register(
    async (api) => {
      await registerAuthRoutes(api, pool, config.nodeEnv === 'production')
      await registerDelivererRoutes(api, pool, config)
      await registerRouteRoutes(api, pool)
      await registerReportRoutes(api, pool, config)
    },
    { prefix: '/api/v1' },
  )

  return app
}
