import { useState, type FormEvent } from 'react'

import { Message } from '../../components/Message'
import { getErrorMessage } from '../../services/api/client'
import { login } from '../../services/api/gestaoApi'
import type { Session } from '../../types/api'

type LoginScreenProps = {
  notice?: string
  onLogin: (session: Session) => void
}

const inputClassName = 'mt-1 block w-full rounded-xl border border-white/10 bg-[#1c1028] px-3 py-3 text-white'

export function LoginScreen({ notice, onLogin }: LoginScreenProps) {
  const [loginName, setLoginName] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitting(true)
    setError(null)

    try {
      onLogin(await login(loginName.trim(), password))
    } catch (reason) {
      setError(getErrorMessage(reason))
      setSubmitting(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#1c1028] px-4 py-8">
      <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-4 rounded-2xl bg-[#2d1a43] p-6 shadow-lg shadow-black/20">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-violet-200">GESTÃO MOTOBOY</p>
          <h1 className="mt-2 text-2xl font-semibold text-white">Entrar</h1>
        </div>

        {notice && <Message kind="info">{notice}</Message>}
        {error && <Message kind="error">{error}</Message>}

        <label className="block text-sm text-violet-200">
          Login
          <input
            type="text"
            autoComplete="username"
            required
            minLength={3}
            value={loginName}
            onChange={(event) => setLoginName(event.target.value)}
            className={inputClassName}
          />
        </label>

        <label className="block text-sm text-violet-200">
          Senha
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={inputClassName}
          />
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-violet-500 px-4 py-3 text-sm font-semibold text-white hover:bg-violet-400 disabled:hover:bg-violet-500"
        >
          {submitting ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </main>
  )
}
