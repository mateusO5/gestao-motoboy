import { useEffect, useState } from 'react'

import { getErrorMessage } from '../../services/api/client'
import type { GestaoApi } from '../../services/api/gestaoApi'
import type { Report, ReportPeriod } from '../../types/api'

type ReportState = { key: string; report: Report | null; error: string | null }

export function useReport(api: GestaoApi, period: ReportPeriod, date: string, delivererId?: string) {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<ReportState>({ key: '', report: null, error: null })
  const key = `${period}|${date}|${delivererId ?? ''}|${attempt}`

  useEffect(() => {
    let cancelled = false

    api
      .getReport(period, date, delivererId)
      .then((report) => !cancelled && setState({ key, report, error: null }))
      .catch((reason: unknown) =>
        !cancelled && setState((previous) => ({ key, report: previous.report, error: getErrorMessage(reason) })),
      )

    return () => {
      cancelled = true
    }
  }, [api, period, date, delivererId, key])

  // Enquanto a chave do estado difere da consulta atual, há uma requisição em andamento.
  const loading = state.key !== key
  return {
    report: state.report,
    loading,
    error: loading ? null : state.error,
    retry: () => setAttempt((current) => current + 1),
  }
}
