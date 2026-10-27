import { randomBytes, scrypt as callbackScrypt, timingSafeEqual } from 'node:crypto'

const KEY_LENGTH = 64

function deriveKey(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    callbackScrypt(password, salt, KEY_LENGTH, (error, derivedKey) => {
      if (error) {
        reject(error)
      } else {
        resolve(derivedKey)
      }
    })
  })
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const derivedKey = await deriveKey(password, salt)
  return `scrypt$${salt.toString('base64url')}$${derivedKey.toString('base64url')}`
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const [algorithm, saltValue, keyValue] = storedHash.split('$')
  if (algorithm !== 'scrypt' || !saltValue || !keyValue) {
    return false
  }

  const salt = Buffer.from(saltValue, 'base64url')
  const expectedKey = Buffer.from(keyValue, 'base64url')
  if (salt.length !== 16 || expectedKey.length !== KEY_LENGTH) {
    return false
  }

  const derivedKey = await deriveKey(password, salt)
  return timingSafeEqual(derivedKey, expectedKey)
}
