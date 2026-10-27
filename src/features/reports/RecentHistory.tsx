import { useEffect, useState } from 'react'

import { Message } from '../../components/Message'
import { addDays, formatDate } from '../../domain/dates'
import { formatCents } from '../../domain/money'
import { getErrorMessage } from '../../services/api/client'
import type { GestaoApi } from '../../services/api/gestaoApi'
import type { Report } from '../../types/api'

const HISTORY_DAYS = 7

type RecentHistoryProps = {
  api: GestaoApi
  today: string
  delivererId?: string
}

type HistoryState = { key: string; days: Report[] | null; error: string | null }

// Lista os últimos dias, do mais recente para o mais antigo, incluindo dias sem registros.
export function RecentHistory({ api, today, delivererId }: RecentHistoryProps) {
  const [state, setState] = useState<HistoryState>({ key: '', days: null, error: null })
  const key = `${today}|${delivererId ?? ''}`

  useEffect(() => {
    let cancelled = false

    const dates = Array.from({ length: HISTORY_DAYS }, (_, index) => addDays(today, -index))
    Promise.all(dates.map((date) => api.getReport('day', date, delivererId)))
      .then((days) => !cancelled && setState({ key, days, error: null }))
      .catch((reason: unknown) => !cancelled && setState({ key, days: null, error: getErrorMessage(reason) }))

    return () => {
      cancelled = true
    }
  }, [api, today, delivererId, key])

  const loading = state.key !== key
  const days = loading ? null : state.days
  const error = loading ? null : state.error

  return (
    <section aria-labelledby="history-title" className="space-y-3">
      <h3 id="history-title" className="text-lg font-semibold text-white">
        Histórico dos últimos {HISTORY_DAYS} dias
      </h3>

      {error && <Message kind="error">{error}</Message>}
      {loading && <Message kind="info">Carregando histórico…</Message>}

      {days && (
        <ul className="divide-y divide-white/10 rounded-xl border border-white/10">
          {days.map((day) => (
            <li key={day.period.startDate} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
              <span className="font-medium text-white">{formatDate(day.period.startDate)}</span>
              {day.totals.trips === 0 ? (
                <span className="text-violet-300">Sem registros</span>
              ) : (
                <span className="text-violet-200">
                  {day.totals.orders} pedidos · {day.totals.trips} saídas ·{' '}
                  <strong className="text-white">{formatCents(day.totals.totalValueCents)}</strong>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
