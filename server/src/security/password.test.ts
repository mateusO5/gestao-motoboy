import { describe, expect, it } from 'vitest'

import { hashPassword, verifyPassword } from './password.js'
import { createSessionToken, hashSessionToken } from './session-token.js'

describe('authentication token helpers', () => {
  it('verifies a password hash without storing the original password', async () => {
    const password = 'secure-admin-password'
    const hash = await hashPassword(password)

    expect(hash).not.toContain(password)
    expect(await verifyPassword(password, hash)).toBe(true)
    expect(await verifyPassword('incorrect-password', hash)).toBe(false)
  })

  it('creates opaque tokens and stores a one-way token digest', () => {
    const first = createSessionToken()
    const second = createSessionToken()

    expect(first.token).not.toBe(second.token)
    expect(first.tokenHash).toBe(hashSessionToken(first.token))
    expect(first.tokenHash).not.toContain(first.token)
  })
})
