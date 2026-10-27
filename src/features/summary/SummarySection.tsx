import { Metric } from '../../components/Metric'

type SummarySectionProps = {
  orderCount: number
  tripCount: number
  total: number
  trips: string[][]
}

export function SummarySection({ orderCount, tripCount, total, trips }: SummarySectionProps) {
  return (
    <section className="rounded-2xl bg-[#2d1a43] p-4 shadow-lg shadow-black/20">
      <h2 className="mb-4 text-lg font-semibold text-white">Resumo do dia</h2>
      <div className="grid grid-cols-3 gap-2">
        <Metric label="Pedidos" value={orderCount} />
        <Metric label="Saídas" value={tripCount} />
        <Metric label="Total" value={`R$ ${total.toFixed(2)}`} />
      </div>

      <div className="mt-5 border-t border-white/10 pt-4">
        <h3 className="mb-3 text-sm font-semibold text-violet-100">Bairros por saída</h3>
        {trips.length === 0 ? (
          <p className="text-sm text-violet-300">Nenhuma saída realizada hoje.</p>
        ) : (
          <div className="space-y-3">
            {trips.map((trip, index) => (
              <div key={`${index}-${trip.join('-')}`} className="rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-semibold text-white">Saída {index + 1}</span>
                  <span className="text-xs text-violet-300">{trip.length} bairros</span>
                </div>
                <p className="text-sm leading-6 text-violet-100">{trip.join(', ')}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
