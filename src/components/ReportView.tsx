import { formatDate } from '../domain/dates'
import { formatCents } from '../domain/money'
import type { Report } from '../types/api'
import { Message } from './Message'
import { Metric } from './Metric'

type ReportViewProps = {
  report: Report | null
  loading: boolean
  error: string | null
  onRetry: () => void
}

export function ReportView({ report, loading, error, onRetry }: ReportViewProps) {
  if (error) {
    return (
      <div className="space-y-3">
        <Message kind="error">{error}</Message>
        <button
          type="button"
          onClick={onRetry}
          className="rounded-xl border border-violet-300/40 px-4 py-2 text-sm font-semibold text-violet-100 hover:bg-white/10"
        >
          Tentar novamente
        </button>
      </div>
    )
  }

  if (!report) {
    return <Message kind="info">Carregando dados…</Message>
  }

  const { period, totals, deliverers } = report
  const periodLabel =
    period.startDate === period.endDate
      ? formatDate(period.startDate)
      : `${formatDate(period.startDate)} a ${formatDate(period.endDate)}`

  const shifts = [
    { key: 'afternoon', label: 'Turno da tarde' },
    { key: 'night', label: 'Turno da noite' },
  ] as const

  return (
    <div className={`space-y-5 ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
      <p className="text-sm text-violet-200">Período: {periodLabel}</p>

      <section className="rounded-2xl border border-violet-300/25 bg-gradient-to-br from-violet-500/25 to-[#2d1a43] p-5 text-center sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-violet-200">Total de ganhos</p>
        <p className="mt-2 text-4xl font-bold text-white sm:text-5xl">{formatCents(totals.totalValueCents)}</p>
      </section>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Metric label="Rotas" value={totals.orders} />
        <Metric label="Saídas" value={totals.trips} />
        <Metric label="Valor das rotas" value={formatCents(totals.variableValueCents)} />
        <Metric label="Diárias" value={formatCents(totals.allowanceCents)} />
        <Metric label="Adicionais" value={formatCents(totals.earlyEntryBonusCents)} />
        <Metric label="Total geral" value={formatCents(totals.totalValueCents)} />
      </div>

      <section aria-labelledby="earnings-detail-title" className="space-y-3">
        <h3 id="earnings-detail-title" className="text-lg font-semibold text-white">Detalhamento dos ganhos</h3>
        <div className="grid gap-3 md:grid-cols-2">
          {shifts.map(({ key, label }) => {
            const shift = totals ? report.deliverers.reduce(
              (sum, deliverer) => ({
                orders: sum.orders + deliverer.shifts[key].orders,
                trips: sum.trips + deliverer.shifts[key].trips,
                variableValueCents: sum.variableValueCents + deliverer.shifts[key].variableValueCents,
                allowanceCents: sum.allowanceCents + deliverer.shifts[key].allowanceCents,
                earlyEntryBonusCents: sum.earlyEntryBonusCents + deliverer.shifts[key].earlyEntryBonusCents,
                totalValueCents: sum.totalValueCents + deliverer.shifts[key].totalValueCents,
              }),
              { orders: 0, trips: 0, variableValueCents: 0, allowanceCents: 0, earlyEntryBonusCents: 0, totalValueCents: 0 },
            ) : null
            return (
              <article key={key} className="space-y-2 rounded-xl border border-white/10 bg-[#2d1a43] p-4">
                <h4 className="font-semibold text-white">{label}</h4>
                <div className="flex justify-between gap-3 text-sm text-violet-200"><span>Rotas</span><span>{shift?.orders ?? 0}</span></div>
                <div className="flex justify-between gap-3 text-sm text-violet-200"><span>Valor das rotas</span><span>{formatCents(shift?.variableValueCents ?? 0)}</span></div>
                <div className="flex justify-between gap-3 text-sm text-violet-200"><span>Diárias</span><span>{formatCents(shift?.allowanceCents ?? 0)}</span></div>
                {key === 'night' && (
                  <div className="flex justify-between gap-3 text-sm text-violet-200"><span>Entrada antecipada</span><span>{formatCents(shift?.earlyEntryBonusCents ?? 0)}</span></div>
                )}
                <div className="flex justify-between gap-3 border-t border-white/10 pt-2 font-semibold text-white"><span>Total</span><span>{formatCents(shift?.totalValueCents ?? 0)}</span></div>
              </article>
            )
          })}
        </div>
      </section>

      {deliverers.length === 0 ? (
        <Message kind="info">Nenhum registro neste período. Todos os valores são zero.</Message>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <caption className="sr-only">Valores por entregador no período</caption>
            <thead className="bg-white/5 text-xs text-violet-200">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Entregador</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Rotas</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Turno tarde</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Turno noite</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {deliverers.map((deliverer) => (
                <tr key={deliverer.delivererId} className="border-t border-white/10">
                  <th scope="row" className="px-4 py-3 font-medium text-white">{deliverer.name}</th>
                  <td className="px-4 py-3 text-right">{deliverer.orders}</td>
                  <td className="px-4 py-3 text-right">{formatCents(deliverer.shifts.afternoon.totalValueCents)}</td>
                  <td className="px-4 py-3 text-right">{formatCents(deliverer.shifts.night.totalValueCents)}</td>
                  <td className="px-4 py-3 text-right font-semibold text-white">{formatCents(deliverer.totalValueCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
