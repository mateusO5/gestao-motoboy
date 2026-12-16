import { useState } from 'react'

import { Message } from '../../components/Message'
import { getErrorMessage } from '../../services/api/client'
import type { GestaoApi } from '../../services/api/gestaoApi'
import type { Report, ReportPeriod } from '../../types/api'
import { downloadConsolidatedReportPdf, downloadDelivererPdf } from './delivererPdf'

type DownloadReportButtonProps = {
  api: GestaoApi
  period: ReportPeriod
  date: string
  delivererId: string
  delivererName: string
  report: Report | null
}

export function DownloadReportButton({
  api,
  period,
  date,
  delivererId,
  delivererName,
  report,
}: DownloadReportButtonProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleDownload() {
    setBusy(true)
    setError(null)
    try {
      await downloadDelivererPdf(await api.getDelivererDetail(period, date, delivererId))
    } catch (reason) {
      setError(getErrorMessage(reason))
    } finally {
      setBusy(false)
    }
  }

  async function handleConsolidatedDownload() {
    if (!report) return
    setBusy(true)
    setError(null)
    try {
      await downloadConsolidatedReportPdf(report)
    } catch (reason) {
      setError(getErrorMessage(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-wrap gap-3">
      {delivererId ? (
        <button
          type="button"
          onClick={handleDownload}
          disabled={busy}
          className="rounded-xl bg-violet-500 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-400 disabled:opacity-60"
        >
          {busy ? 'Gerando PDF…' : `Baixar relatório de ${delivererName}`}
        </button>
      ) : report ? (
        <button
          type="button"
          onClick={handleConsolidatedDownload}
          disabled={busy}
          className="rounded-xl border border-violet-400/50 px-4 py-2 text-sm font-semibold text-violet-100 hover:bg-white/10 disabled:opacity-60"
        >
          {busy ? 'Gerando PDF…' : 'Baixar relatório consolidado'}
        </button>
      ) : null}
      {error && <Message kind="error">{error}</Message>}
    </div>
  )
}
