import { useState } from 'react'

import { ReportView } from '../../components/ReportView'
import { getTodayKey } from '../../domain/dates'
import type { GestaoApi } from '../../services/api/gestaoApi'
import { useReport } from '../reports/useReport'
import { ResetDayButton } from '../reports/ResetDayButton'

type SummarySectionProps = {
  api: GestaoApi
}

export function SummarySection({ api }: SummarySectionProps) {
  const [date, setDate] = useState(getTodayKey)
  const { report, loading, error, retry } = useReport(api, 'day', date)

  return (
    <section aria-labelledby="summary-title" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="summary-title" className="text-2xl font-semibold text-white">Resumo do dia</h2>
          <p className="mt-1 text-sm text-violet-200">Valores gerais e por entregador, direto do servidor.</p>
        </div>
        <label className="text-sm text-violet-200">
          Data
          <input
            type="date"
            value={date}
            max={getTodayKey()}
            onChange={(event) => event.target.value && setDate(event.target.value)}
            className="mt-1 block rounded-xl border border-white/10 bg-[#1c1028] px-3 py-2 text-white"
          />
        </label>
      </div>

      <ReportView report={report} loading={loading} error={error} onRetry={retry} />
      <ResetDayButton api={api} date={date} onReset={retry} />
    </section>
  )
}
