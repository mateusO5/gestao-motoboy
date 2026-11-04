import { useState } from 'react'

import { formatDate } from '../../domain/dates'
import { getErrorMessage } from '../../services/api/client'
import type { GestaoApi } from '../../services/api/gestaoApi'
import { Message } from '../../components/Message'

type ResetDayButtonProps = {
  api: GestaoApi
  date: string
  onReset: () => void
}

export function ResetDayButton({ api, date, onReset }: ResetDayButtonProps) {
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'success'; text: string } | null>(null)

  async function handleReset() {
    const confirmed = window.confirm(
      `Apagar DEFINITIVAMENTE todas as saídas e diárias de ${formatDate(date)} e os rascunhos de rotas em andamento?\n\nEsta ação não pode ser desfeita.`,
    )
    if (!confirmed) return

    setBusy(true)
    setFeedback(null)
    try {
      const result = await api.resetDay(date)
      setFeedback({ kind: 'success', text: `Dia resetado: ${result.deletedTrips} saída(s) apagada(s).` })
      onReset()
    } catch (reason) {
      setFeedback({ kind: 'error', text: getErrorMessage(reason) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={handleReset}
        disabled={busy}
        className="rounded-xl border border-red-300/40 bg-red-500/15 px-4 py-2 text-sm font-semibold text-red-100 hover:bg-red-500/25 disabled:opacity-60"
      >
        {busy ? 'Resetando...' : `Resetar dia ${formatDate(date)}`}
      </button>
      {feedback && <Message kind={feedback.kind}>{feedback.text}</Message>}
    </div>
  )
}
