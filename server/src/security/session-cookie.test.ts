import { describe, expect, it } from 'vitest'

import { clearSessionCookie, createSessionCookie, readSessionCookie, sessionCookieName } from './session-cookie.js'

describe('session cookie helpers', () => {
  it('reads only a well-formed opaque session token', () => {
    const token = 'a'.repeat(43)

    expect(readSessionCookie(`other=value; ${sessionCookieName}=${token}`)).toBe(token)
    expect(readSessionCookie(`${sessionCookieName}=invalid.token`)).toBeUndefined()
    expect(readSessionCookie(undefined)).toBeUndefined()
  })

  it('creates persistent HttpOnly cookies and clears them with matching attributes', () => {
    const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000)
    const developmentCookie = createSessionCookie('a'.repeat(43), expiresAt, false)
    const productionCookie = createSessionCookie('a'.repeat(43), expiresAt, true)
    const clearedCookie = clearSessionCookie(true)
    const maxAge = Number(/Max-Age=(\d+)/.exec(developmentCookie)?.[1])

    expect(developmentCookie).toContain('HttpOnly')
    expect(developmentCookie).toContain('SameSite=Lax')
    expect(maxAge).toBeGreaterThanOrEqual(43199)
    expect(maxAge).toBeLessThanOrEqual(43200)
    expect(developmentCookie).not.toContain('Secure')
    expect(productionCookie).toContain('SameSite=None; Secure')
    expect(clearedCookie).toContain('Path=/api/v1; HttpOnly; SameSite=None; Secure; Max-Age=0')
  })
})
