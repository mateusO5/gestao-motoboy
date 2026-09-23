import { useState } from 'react'

import { DAILY_FEE, PRIMARY_ROUTE_NAMES, ROUTES } from './data/routes'

const primaryRoutes = ROUTES.filter((route) => PRIMARY_ROUTE_NAMES.includes(route.name))
const allRoutes = [...ROUTES].sort((firstRoute, secondRoute) => firstRoute.name.localeCompare(secondRoute.name))

type Section = 'routes' | 'summary' | 'history'

const navigationItems: { id: Section; label: string }[] = [
  { id: 'routes', label: 'Rotas por bairro' },
  { id: 'summary', label: 'Resumo do dia' },
  { id: 'history', label: 'Histórico' },
]

const historyItems = [
  { label: 'Ontem', orders: 12, trips: 2, value: 121 },
  { label: 'Esta semana', orders: 38, trips: 7, value: 392 },
]

export default function App() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [activeSection, setActiveSection] = useState<Section>('routes')
  const [selectedRouteNames, setSelectedRouteNames] = useState<string[]>([])
  const [showAllRoutes, setShowAllRoutes] = useState(false)

  const visibleRoutes = showAllRoutes ? allRoutes : primaryRoutes
  const selectedRoutes = ROUTES.filter((route) => selectedRouteNames.includes(route.name))
  const totalCurrent = selectedRoutes.reduce((sum, route) => sum + route.value, 0)
  const totalWithDailyFee = totalCurrent + DAILY_FEE
  const totalTrips = selectedRoutes.length > 0 ? 1 : 0

  const toggleRoute = (routeName: string) => {
    setSelectedRouteNames((currentNames) =>
      currentNames.includes(routeName)
        ? currentNames.filter((name) => name !== routeName)
        : [...currentNames, routeName],
    )
  }

  const selectSection = (section: Section) => {
    setActiveSection(section)
    setIsMenuOpen(false)
  }

  const renderSection = () => {
    if (activeSection === 'summary') {
      return (
        <section className="rounded-2xl bg-[#2d1a43] p-4 shadow-lg shadow-black/20">
          <h2 className="mb-4 text-lg font-semibold text-white">Resumo do dia</h2>
          <div className="grid grid-cols-3 gap-2">
            <Metric label="Pedidos" value={selectedRoutes.length} />
            <Metric label="Saídas" value={totalTrips} />
            <Metric label="Total" value={`R$ ${totalWithDailyFee.toFixed(2)}`} />
          </div>
        </section>
      )
    }

    if (activeSection === 'history') {
      return (
        <section className="rounded-2xl bg-[#2d1a43] p-4 shadow-lg shadow-black/20">
          <h2 className="mb-4 text-lg font-semibold text-white">Histórico</h2>
          <div className="space-y-3">
            {[{ label: 'Hoje', orders: selectedRoutes.length, trips: totalTrips, value: totalWithDailyFee }, ...historyItems].map(
              (item) => (
              <div key={item.label} className="rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-white">{item.label}</span>
                  <span className="font-semibold text-violet-200">R$ {item.value.toFixed(2)}</span>
                </div>
                <div className="mt-2 text-xs text-violet-200">
                  {item.orders} pedidos · {item.trips} saídas
                </div>
              </div>
              ),
            )}
          </div>
        </section>
      )
    }

    return (
      <section className="rounded-2xl bg-[#2d1a43] p-4 shadow-lg shadow-black/20">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">
            {showAllRoutes ? 'Todas as rotas' : 'Rotas prioritárias'}
          </h2>
          <button
            type="button"
            className="text-xs font-medium text-violet-200"
            onClick={() => setShowAllRoutes((currentValue) => !currentValue)}
          >
            {showAllRoutes ? 'Ver prioritárias' : 'Ver todas as rotas'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {visibleRoutes.map((route) => (
            <button
              key={route.name}
              type="button"
              aria-pressed={selectedRouteNames.includes(route.name)}
              onClick={() => toggleRoute(route.name)}
              className={`rounded-xl border px-3 py-3 text-left transition hover:bg-white/10 ${
                selectedRouteNames.includes(route.name)
                  ? 'border-violet-300 bg-violet-500/30'
                  : 'border-white/10 bg-white/5'
              }`}
            >
              <div className="text-xs text-violet-200">{route.name}</div>
              <div className="mt-1 flex items-center justify-between text-lg font-semibold text-white">
                <span>R$ {route.value}</span>
                {selectedRouteNames.includes(route.name) && <span className="text-sm">✓</span>}
              </div>
            </button>
          ))}
        </div>

        <div className="mt-5 rounded-xl border border-white/10 bg-white/5 p-3 text-sm text-violet-200">
          <div className="flex items-center justify-between">
            <span>Saída atual</span>
            <span className="font-semibold text-white">{selectedRoutes.length} pedidos</span>
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span>Valor da saída</span>
            <span className="font-semibold text-white">R$ {totalCurrent.toFixed(2)}</span>
          </div>
        </div>

        <button
          type="button"
          className="mt-5 w-full rounded-xl bg-violet-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-violet-400"
        >
          Entregar pedido
        </button>
      </section>
    )
  }

  return (
    <main className="min-h-screen bg-[#1c1028] px-4 py-5 text-white">
      <div className="mx-auto max-w-md">
        <header className="mb-5 flex items-center justify-between">
          <button
            type="button"
            aria-label="Abrir menu"
            aria-expanded={isMenuOpen}
            onClick={() => setIsMenuOpen(true)}
            className="flex size-10 items-center justify-center rounded-full bg-white/10 text-lg"
          >
            ☰
          </button>

          <div className="rounded-full bg-white/10 px-3 py-2 text-xs font-semibold tracking-[0.2em] text-violet-200">
            APP ENTREGADOR
          </div>

          <div className="flex size-10 items-center justify-center rounded-full bg-white/10 text-lg">
            🏠
          </div>
        </header>

        <section className="mb-5 rounded-2xl bg-[#2d1a43] p-4 shadow-lg shadow-black/20">
          <div className="mb-3 flex items-center justify-between text-sm text-violet-200">
            <span>Ganhos atuais</span>
            <span>Hoje</span>
          </div>

          <div className="text-3xl font-bold text-white">R$ {totalCurrent.toFixed(2)}</div>

          <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3 text-sm text-violet-200">
            <span>Diária</span>
            <span>R$ {DAILY_FEE.toFixed(2)}</span>
          </div>

          <div className="mt-2 flex items-center justify-between text-sm text-violet-200">
            <span>Total</span>
            <span className="text-base font-semibold text-white">R$ {totalWithDailyFee.toFixed(2)}</span>
          </div>
        </section>

        {renderSection()}
      </div>

      {isMenuOpen && (
        <div className="fixed inset-0 z-10 bg-black/50" onClick={() => setIsMenuOpen(false)}>
          <aside
            className="h-full w-72 bg-[#241331] p-5 shadow-2xl"
            aria-label="Menu principal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-8 flex items-center justify-between">
              <span className="text-sm font-semibold tracking-[0.15em] text-violet-200">MENU</span>
              <button
                type="button"
                aria-label="Fechar menu"
                className="flex size-9 items-center justify-center rounded-full bg-white/10 text-lg"
                onClick={() => setIsMenuOpen(false)}
              >
                ×
              </button>
            </div>

            <nav className="space-y-2">
              {navigationItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`w-full rounded-xl px-3 py-3 text-left text-sm transition ${
                    activeSection === item.id
                      ? 'bg-violet-500 font-semibold text-white'
                      : 'text-violet-100 hover:bg-white/10'
                  }`}
                  onClick={() => selectSection(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          </aside>
        </div>
      )}
    </main>
  )
}

function Metric({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 p-3">
      <div className="text-xs text-violet-200">{label}</div>
      <div className="mt-2 text-sm font-semibold text-white">{value}</div>
    </div>
  )
}