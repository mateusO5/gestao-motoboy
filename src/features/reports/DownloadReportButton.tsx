import { useState } from 'react'

import { Message } from '../../components/Message'
import { getErrorMessage } from '../../services/api/client'
import type { GestaoApi } from '../../services/api/gestaoApi'
import type { ReportPeriod } from '../../types/api'
import { downloadDelivererPdf } from './delivererPdf'

type DownloadReportButtonProps = {
  api: GestaoApi
  period: ReportPeriod
  date: string
  delivererId: string
  delivererName: string
}

export function DownloadReportButton({ api, period, date, delivererId, delivererName }: DownloadReportButtonProps) {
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

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={handleDownload}
        disabled={busy}
        className="rounded-xl bg-violet-500 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-400 disabled:opacity-60"
      >
        {busy ? 'Gerando PDF…' : `Baixar relatório de ${delivererName}`}
      </button>
      {error && <Message kind="error">{error}</Message>}
    </div>
  )
}
