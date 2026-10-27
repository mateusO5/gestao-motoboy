import type { DayRecord } from '../../types/history'

type HistorySectionProps = {
  todayKey: string
  todayRecord: DayRecord
  dayHistory: DayRecord[]
}

const historyItems = [
  { label: 'Ontem', orders: 12, trips: 2, value: 121 },
  { label: 'Esta semana', orders: 38, trips: 7, value: 392 },
]

export function HistorySection({ todayKey, todayRecord, dayHistory }: HistorySectionProps) {
  const records = [
    todayRecord,
    ...dayHistory.filter((record) => record.date !== todayKey),
    ...historyItems.map((item) => ({ ...item, date: item.label, tripRoutes: [] })),
  ]

  return (
    <section className="rounded-2xl bg-[#2d1a43] p-4 shadow-lg shadow-black/20">
      <h2 className="mb-4 text-lg font-semibold text-white">Histórico</h2>
      <div className="space-y-3">
        {records.map((item) => (
          <div key={item.date} className="rounded-xl border border-white/10 bg-white/5 p-3">
            <div className="flex items-center justify-between">
              <span className="font-medium text-white">{item.date === todayKey ? 'Hoje' : item.date}</span>
              <span className="font-semibold text-violet-200">R$ {item.value.toFixed(2)}</span>
            </div>
            <div className="mt-2 text-xs text-violet-200">
              {item.orders} pedidos · {item.trips} saídas
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
