export const sessionCookieName = 'gestao_motoboy_session'

const sessionTokenPattern = /^[A-Za-z0-9_-]{40,64}$/

function cookieAttributes(secure: boolean) {
  return `Path=/api/v1; HttpOnly; SameSite=${secure ? 'None' : 'Lax'}${secure ? '; Secure' : ''}`
}

export function readSessionCookie(cookieHeader: string | undefined) {
  if (!cookieHeader) {
    return undefined
  }

  const cookie = cookieHeader
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${sessionCookieName}=`))
  const token = cookie?.slice(sessionCookieName.length + 1)

  return token && sessionTokenPattern.test(token) ? token : undefined
}

export function createSessionCookie(token: string, expiresAt: Date, secure: boolean) {
  const maxAge = Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000))
  return `${sessionCookieName}=${token}; ${cookieAttributes(secure)}; Max-Age=${maxAge}; Expires=${expiresAt.toUTCString()}`
}

export function clearSessionCookie(secure: boolean) {
  return `${sessionCookieName}=; ${cookieAttributes(secure)}; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`
}
