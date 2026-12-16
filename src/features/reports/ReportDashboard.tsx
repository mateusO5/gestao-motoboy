import { useState } from 'react'

import { getTodayKey } from '../../domain/dates'
import type { GestaoApi } from '../../services/api/gestaoApi'
import type { Deliverer, ReportPeriod, Route } from '../../types/api'
import { ReportView } from '../../components/ReportView'
import { DayManagement } from './DayManagement'
import { DownloadReportButton } from './DownloadReportButton'
import { PeriodNavigator } from './PeriodNavigator'
import { RecentHistory } from './RecentHistory'
import { ReportChart } from './ReportChart'
import { ResetDayButton } from './ResetDayButton'
import { useReport } from './useReport'

type ReportDashboardProps = {
  api: GestaoApi
  deliverers: Deliverer[]
  routes: Route[]
  mode: 'summary' | 'reports'
}

const fieldClassName = 'mt-1 block w-full rounded-xl border border-white/10 bg-[#1c1028] px-3 py-2 text-white'

export function ReportDashboard({ api, deliverers, routes, mode }: ReportDashboardProps) {
  const [period, setPeriod] = useState<ReportPeriod>('day')
  const [referenceDate, setReferenceDate] = useState(getTodayKey)
  const [detailDate, setDetailDate] = useState<string | null>(null)
  const [delivererId, setDelivererId] = useState('')
  const [historyVersion, setHistoryVersion] = useState(0)
  const selectedDeliverer = deliverers.find((deliverer) => deliverer.id === delivererId)
  const { report, loading, error, retry } = useReport(api, period, referenceDate, delivererId || undefined)
  const selectedDay = period === 'day' ? referenceDate : detailDate

  const changePeriod = (nextPeriod: ReportPeriod) => {
    setPeriod(nextPeriod)
    setDetailDate(null)
  }

  const refreshAfterChange = () => {
    retry()
    setHistoryVersion((version) => version + 1)
  }

  return (
    <section aria-labelledby={`${mode}-title`} className="space-y-6">
      <div>
        <h2 id={`${mode}-title`} className="text-2xl font-semibold text-white">
          {mode === 'summary' ? 'Resumo do dia' : 'Relatórios'}
        </h2>
        <p className="mt-1 text-sm text-violet-200">
          {mode === 'summary'
            ? 'Ganhos, rotas e diárias do dia, com os mesmos dados dos Relatórios.'
            : 'Consulte e gerencie os ganhos por dia, semana ou mês.'}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_18rem] md:items-end">
        <PeriodNavigator
          period={period}
          date={referenceDate}
          onPeriodChange={changePeriod}
          showPeriodTabs={mode === 'reports'}
          onDateChange={(date) => {
            setReferenceDate(date)
            if (period === 'day') setDetailDate(date)
          }}
        />
        <label className="text-sm text-violet-200">
          Entregador
          <select value={delivererId} onChange={(event) => setDelivererId(event.target.value)} className={fieldClassName}>
            <option value="">Todos os entregadores</option>
            {deliverers.map((deliverer) => (
              <option key={deliverer.id} value={deliverer.id}>
                {deliverer.name}{deliverer.active ? '' : ' (inativo)'}
              </option>
            ))}
          </select>
        </label>
      </div>

      <DownloadReportButton
        api={api}
        period={period}
        date={referenceDate}
        delivererId={selectedDeliverer?.id ?? ''}
        delivererName={selectedDeliverer?.name ?? ''}
        report={report}
      />

      <ReportView report={report} loading={loading} error={error} onRetry={retry} />
      {report && (
        <ReportChart
          period={period}
          days={report.byDate}
          selectedDate={selectedDay}
          onSelectDate={setDetailDate}
        />
      )}

      {selectedDay && (
        <DayManagement
          api={api}
          date={selectedDay}
          delivererId={delivererId || undefined}
          deliverers={deliverers}
          routes={routes}
          onChanged={refreshAfterChange}
        />
      )}

      {period === 'day' && (
        <ResetDayButton
          api={api}
          date={referenceDate}
          onReset={() => {
            retry()
            setHistoryVersion((version) => version + 1)
          }}
        />
      )}
      {mode === 'reports' && (
        <RecentHistory key={historyVersion} api={api} today={getTodayKey()} delivererId={delivererId || undefined} />
      )}
    </section>
  )
}
