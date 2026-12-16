import { useCallback, useEffect, useState } from 'react'

import { LoginScreen } from './features/auth/LoginScreen'
import { AppShell } from './features/shell/AppShell'
import { restoreSession } from './services/api/gestaoApi'
import type { Session } from './types/api'

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [notice, setNotice] = useState<string>()
  const [restoringSession, setRestoringSession] = useState(true)

  useEffect(() => {
    let cancelled = false

    restoreSession()
      .then((restoredSession) => {
        if (!cancelled) {
          setSession(restoredSession)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setNotice('Não foi possível verificar a sessão. Entre novamente.')
        }
      })
      .finally(() => {
        if (!cancelled) {
          setRestoringSession(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  const handleLogin = (newSession: Session) => {
    setNotice(undefined)
    setSession(newSession)
  }

  const handleSessionExpired = useCallback(() => {
    setNotice('Sua sessão expirou. Entre novamente.')
    setSession(null)
  }, [])

  const handleLogout = useCallback(() => {
    setNotice(undefined)
    setSession(null)
  }, [])

  if (restoringSession) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#1c1028] px-4 text-violet-100">
        <p role="status">Verificando sessão…</p>
      </main>
    )
  }

  if (!session) {
    return <LoginScreen notice={notice} onLogin={handleLogin} />
  }

  return <AppShell session={session} onLogout={handleLogout} onSessionExpired={handleSessionExpired} />
}
