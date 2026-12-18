import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from './client'
import { createGestaoApi } from './gestaoApi'

const fetchMock = vi.fn<typeof fetch>()

describe('draft API requests', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:3000/api/v1')
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    fetchMock.mockReset()
  })

  it('loads the saved routeIds for a deliverer', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ routeIds: ['pituba', 'pituba'] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    const api = createGestaoApi(vi.fn())
    await expect(api.getDraft('deliverer-a')).resolves.toEqual(['pituba', 'pituba'])
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      'http://localhost:3000/api/v1/deliverers/deliverer-a/draft',
    )
  })

  it('sends only routeIds when saving a draft', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ routeIds: ['pituba'] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    const api = createGestaoApi(vi.fn())
    await api.saveDraft('deliverer-a', ['pituba'])

    const [url, options] = fetchMock.mock.calls[0] ?? []
    expect(String(url)).toBe('http://localhost:3000/api/v1/deliverers/deliverer-a/draft')
    expect(options).toMatchObject({
      method: 'PUT',
      body: JSON.stringify({ routeIds: ['pituba'] }),
    })
  })

  it('preserves API validation errors for the caller', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Os dados enviados são inválidos.',
            requestId: 'request-1',
          },
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    const api = createGestaoApi(vi.fn())
    await expect(api.saveDraft('deliverer-a', ['pituba'])).rejects.toMatchObject({
      name: 'ApiError',
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Os dados enviados são inválidos.',
    } satisfies Partial<ApiError>)
  })
})
