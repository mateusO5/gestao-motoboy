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

  return (
    <div className={`space-y-4 ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
      <p className="text-sm text-violet-200">Período: {periodLabel}</p>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Metric label="Pedidos" value={totals.orders} />
        <Metric label="Saídas" value={totals.trips} />
        <Metric label="Ganho variável" value={formatCents(totals.variableValueCents)} />
        <Metric label="Diárias" value={formatCents(totals.allowanceCents)} />
        <Metric label="Total geral" value={formatCents(totals.totalValueCents)} />
      </div>

      {deliverers.length === 0 ? (
        <Message kind="info">Nenhum registro neste período. Todos os valores são zero.</Message>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <caption className="sr-only">Valores por entregador no período</caption>
            <thead className="bg-white/5 text-xs text-violet-200">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Entregador</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Pedidos</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Saídas</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Ganho variável</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Diárias</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {deliverers.map((deliverer) => (
                <tr key={deliverer.delivererId} className="border-t border-white/10">
                  <th scope="row" className="px-4 py-3 font-medium text-white">{deliverer.name}</th>
                  <td className="px-4 py-3 text-right">{deliverer.orders}</td>
                  <td className="px-4 py-3 text-right">{deliverer.trips}</td>
                  <td className="px-4 py-3 text-right">{formatCents(deliverer.variableValueCents)}</td>
                  <td className="px-4 py-3 text-right">{formatCents(deliverer.allowanceCents)}</td>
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
