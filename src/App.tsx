import { useCallback, useState } from 'react'

import { LoginScreen } from './features/auth/LoginScreen'
import { AppShell } from './features/shell/AppShell'
import type { Session } from './types/api'

// A sessão fica apenas em memória: reiniciar o aplicativo exige novo login.
export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [notice, setNotice] = useState<string>()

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

  if (!session) {
    return <LoginScreen notice={notice} onLogin={handleLogin} />
  }

  return <AppShell session={session} onLogout={handleLogout} onSessionExpired={handleSessionExpired} />
}
