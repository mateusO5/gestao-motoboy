import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError, apiRequest, getErrorMessage } from './client'
import { createGestaoApi, login, restoreSession } from './gestaoApi'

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

  it('logs technical API failures in development without query parameters', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockFetch(Response.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Ocorreu um erro interno.', requestId: 'request-123' } },
      { status: 500 },
    ))

    await expect(apiRequest('/reports?period=day&date=2026-12-10')).rejects.toMatchObject({ code: 'INTERNAL_ERROR' })

    expect(consoleError).toHaveBeenCalledWith(
      '[API] /api/v1/reports request failed',
      expect.objectContaining({ requestId: 'request-123' }),
    )
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain('2026-12-10')
  })

  it('logs in without exposing the session token and restores the admin from the cookie', async () => {
    const admin = { id: 'admin-1', login: 'manager' }
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
      Response.json({ admin, expiresAt: '2026-12-16T03:00:00.000Z' }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(login('manager', 'password')).resolves.toEqual({ admin })
    await expect(restoreSession()).resolves.toEqual({ admin })

    const loginOptions = fetchMock.mock.calls[0]?.[1]
    const restoreOptions = fetchMock.mock.calls[1]?.[1]
    expect(loginOptions?.credentials).toBe('include')
    expect(restoreOptions?.credentials).toBe('include')
    expect(new Headers(restoreOptions?.headers).get('X-Requested-With')).toBe('XMLHttpRequest')
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain('/api/v1/auth/session')
  })

  it('treats a rejected session cookie as a signed-out state', async () => {
    mockFetch(Response.json(
      { error: { code: 'UNAUTHENTICATED', message: 'A sessão expirou.' } },
      { status: 401 },
    ))

    await expect(restoreSession()).resolves.toBeNull()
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

  it('sends cookie credentials and notifies when the session is no longer valid', async () => {
    const fetchMock = mockFetch(Response.json({ error: { code: 'UNAUTHORIZED', message: 'Sessão inválida.' } }, { status: 401 }))
    const onUnauthorized = vi.fn()

    await expect(createGestaoApi(onUnauthorized).getRoutes()).rejects.toBeInstanceOf(ApiError)

    expect(onUnauthorized).toHaveBeenCalledOnce()
    const requestOptions = (fetchMock.mock.calls[0] as unknown as [unknown, RequestInit])[1]
    expect(requestOptions.credentials).toBe('include')
    expect(new Headers(requestOptions.headers).has('Authorization')).toBe(false)
  })
})
