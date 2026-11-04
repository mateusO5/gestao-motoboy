import { useState } from 'react'

import { ReportView } from '../../components/ReportView'
import { dateToWeekInput, getTodayKey, monthInputToDate, weekInputToDate } from '../../domain/dates'
import type { GestaoApi } from '../../services/api/gestaoApi'
import type { Deliverer, ReportPeriod } from '../../types/api'
import { DownloadReportButton } from './DownloadReportButton'
import { RecentHistory } from './RecentHistory'
import { ResetDayButton } from './ResetDayButton'
import { useReport } from './useReport'

type ReportsSectionProps = {
  api: GestaoApi
  deliverers: Deliverer[]
}

const periodOptions: { value: ReportPeriod; label: string }[] = [
  { value: 'day', label: 'Diário' },
  { value: 'week', label: 'Semanal (segunda a domingo)' },
  { value: 'month', label: 'Mensal' },
]

const inputClassName = 'mt-1 block rounded-xl border border-white/10 bg-[#1c1028] px-3 py-2 text-white'

export function ReportsSection({ api, deliverers }: ReportsSectionProps) {
  const today = getTodayKey()
  const [period, setPeriod] = useState<ReportPeriod>('day')
  const [referenceDate, setReferenceDate] = useState(today)
  const [delivererId, setDelivererId] = useState('')
  const [historyVersion, setHistoryVersion] = useState(0)
  const selectedDeliverer = deliverers.find((deliverer) => deliverer.id === delivererId)
  const { report, loading, error, retry } = useReport(api, period, referenceDate, delivererId || undefined)

  return (
    <section aria-labelledby="reports-title" className="space-y-6">
      <div>
        <h2 id="reports-title" className="text-2xl font-semibold text-white">Relatórios</h2>
        <p className="mt-1 text-sm text-violet-200">Consulte um dia, uma semana ou um mês calendário.</p>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <label className="text-sm text-violet-200">
          Período
          <select
            value={period}
            onChange={(event) => setPeriod(event.target.value as ReportPeriod)}
            className={inputClassName}
          >
            {periodOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>

        {period === 'day' && (
          <label className="text-sm text-violet-200">
            Data
            <input
              type="date"
              value={referenceDate}
              onChange={(event) => event.target.value && setReferenceDate(event.target.value)}
              className={inputClassName}
            />
          </label>
        )}
        {period === 'week' && (
          <label className="text-sm text-violet-200">
            Semana
            <input
              type="week"
              value={dateToWeekInput(referenceDate)}
              onChange={(event) => {
                const monday = weekInputToDate(event.target.value)
                if (monday) setReferenceDate(monday)
              }}
              className={inputClassName}
            />
          </label>
        )}
        {period === 'month' && (
          <label className="text-sm text-violet-200">
            Mês
            <input
              type="month"
              value={referenceDate.slice(0, 7)}
              onChange={(event) => {
                const firstDay = monthInputToDate(event.target.value)
                if (firstDay) setReferenceDate(firstDay)
              }}
              className={inputClassName}
            />
          </label>
        )}

        <label className="text-sm text-violet-200">
          Entregador
          <select value={delivererId} onChange={(event) => setDelivererId(event.target.value)} className={inputClassName}>
            <option value="">Todos</option>
            {deliverers.map((deliverer) => (
              <option key={deliverer.id} value={deliverer.id}>
                {deliverer.name}{deliverer.active ? '' : ' (inativo)'}
              </option>
            ))}
          </select>
        </label>
      </div>

      {selectedDeliverer && (
        <DownloadReportButton
          api={api}
          period={period}
          date={referenceDate}
          delivererId={selectedDeliverer.id}
          delivererName={selectedDeliverer.name}
        />
      )}

      <ReportView report={report} loading={loading} error={error} onRetry={retry} />
      {period === 'day' && <ResetDayButton api={api} date={referenceDate} onReset={() => { retry(); setHistoryVersion((v) => v + 1) }} />}
      <RecentHistory key={historyVersion} api={api} today={today} delivererId={delivererId || undefined} />
    </section>
  )
}
