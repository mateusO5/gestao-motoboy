import { formatCents } from '../../domain/money'
import type { DailyReport, ReportPeriod } from '../../types/api'

type ReportChartProps = {
  period: ReportPeriod
  days: DailyReport[]
  selectedDate: string | null
  onSelectDate: (date: string) => void
}

function dayLabel(date: string, period: ReportPeriod) {
  if (period === 'day') return 'Dia'
  return String(Number(date.slice(-2)))
}

export function ReportChart({ period, days, selectedDate, onSelectDate }: ReportChartProps) {
  const maximum = Math.max(1, ...days.map((day) => day.totals.totalValueCents))
  const gridColumns =
    period === 'week' ? 'grid-cols-7' : period === 'month' ? 'grid-cols-7' : 'grid-cols-1'

  return (
    <section aria-labelledby="earnings-chart-title" className="space-y-4 rounded-2xl bg-[#2d1a43] p-5">
      <div>
        <h3 id="earnings-chart-title" className="text-lg font-semibold text-white">Ganhos no período</h3>
        <p className="text-sm text-violet-200">
          {period === 'day' ? 'Total do dia' : 'Selecione um dia para abrir as rotas'}
        </p>
      </div>
      <div className={`grid ${gridColumns} items-end gap-2 sm:gap-3`}>
        {days.map((day) => {
          const value = day.totals.totalValueCents
          const height = value === 0 ? 3 : Math.max(8, Math.round((value / maximum) * 112))
          const active = selectedDate === day.date
          const label = `${day.date}: ${formatCents(value)}, ${day.totals.orders} rota(s)`
          return (
            <button
              key={day.date}
              type="button"
              title={label}
              aria-label={label}
              aria-pressed={active}
              onClick={() => onSelectDate(day.date)}
              className="group flex min-w-0 flex-col items-center justify-end gap-2 rounded-lg px-1 py-2 text-xs text-violet-200 hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-300"
            >
              <span className="hidden text-[10px] text-white group-hover:block sm:block">
                {formatCents(value)}
              </span>
              <span
                className={`w-full max-w-12 rounded-t-md transition-colors ${
                  active ? 'bg-fuchsia-300' : 'bg-violet-400 group-hover:bg-fuchsia-300'
                }`}
                style={{ height: `${height}px` }}
              />
              <span>{dayLabel(day.date, period)}</span>
              <span className="sr-only">{day.totals.orders} rotas registradas</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
