import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError, apiRequest, getErrorMessage } from './client'
import { createGestaoApi } from './gestaoApi'

function mockFetch(response: Response | Error) {
  const fetchMock = vi.fn(async () => {
    if (response instanceof Error) throw response
    return response
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('API client', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:3000/api/v1')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('turns API error bodies into ApiError with the server message', async () => {
    mockFetch(Response.json({ error: { code: 'INVALID_CREDENTIALS', message: 'Login ou senha inválidos.' } }, { status: 401 }))

    const error = await apiRequest('/auth/login', { method: 'POST', body: {} }).catch((reason: unknown) => reason)

    expect(error).toBeInstanceOf(ApiError)
    expect(getErrorMessage(error)).toBe('Login ou senha inválidos.')
  })

  it('explains connection failures without claiming success', async () => {
    mockFetch(new TypeError('Failed to fetch'))

    const error = await apiRequest('/routes').catch((reason: unknown) => reason)

    expect(getErrorMessage(error)).toContain('Não foi possível conectar à API')
  })

  it('rejects non-JSON responses and accepts empty 204 responses', async () => {
    mockFetch(new Response('<html>Bad gateway</html>', { status: 502 }))
    await expect(apiRequest('/routes')).rejects.toMatchObject({ code: 'INVALID_ERROR_RESPONSE' })

    mockFetch(new Response(null, { status: 204 }))
    await expect(apiRequest('/auth/logout', { method: 'POST' })).resolves.toBeUndefined()
  })

  it('sends the session token and notifies when the session is no longer valid', async () => {
    const fetchMock = mockFetch(Response.json({ error: { code: 'UNAUTHORIZED', message: 'Sessão inválida.' } }, { status: 401 }))
    const onUnauthorized = vi.fn()

    await expect(createGestaoApi('token-de-teste', onUnauthorized).getRoutes()).rejects.toBeInstanceOf(ApiError)

    expect(onUnauthorized).toHaveBeenCalledOnce()
    const headers = (fetchMock.mock.calls[0] as unknown as [unknown, RequestInit])[1].headers as Headers
    expect(headers.get('Authorization')).toBe('Bearer token-de-teste')
  })
})
