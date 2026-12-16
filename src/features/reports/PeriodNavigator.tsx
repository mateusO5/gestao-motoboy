import { addDays, addMonths, formatDate, getTodayKey, startOfWeek } from '../../domain/dates'
import type { ReportPeriod } from '../../types/api'

type PeriodNavigatorProps = {
  period: ReportPeriod
  date: string
  onPeriodChange: (period: ReportPeriod) => void
  onDateChange: (date: string) => void
  showPeriodTabs?: boolean
}

const periods: { value: ReportPeriod; label: string }[] = [
  { value: 'day', label: 'Dia' },
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mês' },
]

function formatMonth(date: string) {
  const parsed = new Date(`${date.slice(0, 7)}-01T00:00:00Z`)
  return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(parsed)
}

function formatWeek(date: string) {
  const start = startOfWeek(date)
  const end = addDays(start, 6)
  const sameYear = start.slice(0, 4) === end.slice(0, 4)
  const formatter = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
    timeZone: 'UTC',
  })
  const first = formatter.format(new Date(`${start}T00:00:00Z`))
  const last = formatter.format(new Date(`${end}T00:00:00Z`))
  return `${first} – ${last}${sameYear ? ` ${end.slice(0, 4)}` : ''}`
}

function getLabel(period: ReportPeriod, date: string) {
  if (period === 'day') return formatDate(date)
  if (period === 'week') return formatWeek(date)
  return formatMonth(date)
}

function shiftDate(date: string, period: ReportPeriod, direction: -1 | 1) {
  if (period === 'day') return addDays(date, direction)
  if (period === 'week') return addDays(startOfWeek(date), direction * 7)
  return addMonths(date, direction)
}

export function PeriodNavigator({
  period,
  date,
  onPeriodChange,
  onDateChange,
  showPeriodTabs = true,
}: PeriodNavigatorProps) {
  const today = getTodayKey()
  const candidateNext = shiftDate(date, period, 1)
  const nextDisabled =
    period === 'week'
      ? startOfWeek(candidateNext) > startOfWeek(today)
      : period === 'month'
        ? candidateNext.slice(0, 7) > today.slice(0, 7)
        : candidateNext > today

  return (
    <div className="space-y-4">
      {showPeriodTabs && (
        <div role="tablist" aria-label="Período do relatório" className="inline-flex rounded-xl bg-white/5 p-1">
          {periods.map((option) => (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={period === option.value}
              onClick={() => onPeriodChange(option.value)}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                period === option.value ? 'bg-violet-500 text-white' : 'text-violet-200 hover:bg-white/10'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#2d1a43] px-4 py-3">
        <button
          type="button"
          aria-label="Período anterior"
          onClick={() => onDateChange(shiftDate(date, period, -1))}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-2xl text-violet-100 hover:bg-white/10"
        >
          ‹
        </button>
        <h3 aria-live="polite" className="text-center text-base font-semibold capitalize text-white sm:text-lg">
          {getLabel(period, date)}
        </h3>
        <button
          type="button"
          aria-label="Próximo período"
          disabled={nextDisabled}
          onClick={() => onDateChange(candidateNext)}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-2xl text-violet-100 hover:bg-white/10 disabled:opacity-40"
        >
          ›
        </button>
      </div>
    </div>
  )
}
