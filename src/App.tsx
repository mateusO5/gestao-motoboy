import { useEffect, useState } from 'react'

import { DAILY_FEE, PRIMARY_ROUTE_NAMES, ROUTES } from './data/routes'

const primaryRoutes = ROUTES.filter((route) => PRIMARY_ROUTE_NAMES.includes(route.name))
const allRoutes = [...ROUTES].sort((firstRoute, secondRoute) => firstRoute.name.localeCompare(secondRoute.name))
const STORAGE_KEY = 'app-entregador-selected-routes'
const COMPLETED_TRIPS_STORAGE_KEY = 'app-entregador-completed-trips'
const DAY_HISTORY_STORAGE_KEY = 'app-entregador-day-history'

type DayRecord = {
  date: string
  orders: number
  trips: number
  value: number
  tripRoutes: string[][]
}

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
  const [selectedRouteNames, setSelectedRouteNames] = useState<string[]>(loadSelectedRoutes)
  const [completedTrips, setCompletedTrips] = useState<string[][]>(loadCompletedTrips)
  const [dayHistory, setDayHistory] = useState<DayRecord[]>(loadDayHistory)
  const [showAllRoutes, setShowAllRoutes] = useState(false)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(selectedRouteNames))
  }, [selectedRouteNames])

  useEffect(() => {
    localStorage.setItem(COMPLETED_TRIPS_STORAGE_KEY, JSON.stringify(completedTrips))
  }, [completedTrips])

  useEffect(() => {
    localStorage.setItem(DAY_HISTORY_STORAGE_KEY, JSON.stringify(dayHistory))
  }, [dayHistory])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const visibleRoutes = showAllRoutes ? allRoutes : primaryRoutes
  const selectedRoutes = ROUTES.filter((route) => selectedRouteNames.includes(route.name))
  const completedRoutes = completedTrips.flatMap((trip) =>
    trip
      .map((routeName) => ROUTES.find((route) => route.name === routeName))
      .filter((route): route is (typeof ROUTES)[number] => Boolean(route)),
  )
  const totalCurrent = completedRoutes.reduce((sum, route) => sum + route.value, 0)
  const currentTripTotal = selectedRoutes.reduce((sum, route) => sum + route.value, 0)
  const totalWithDailyFee = totalCurrent + DAILY_FEE
  const totalTrips = completedTrips.length
  const todayKey = getTodayKey()
  const todayRecord = dayHistory.find((record) => record.date === todayKey)
  const summaryTrips = [...(todayRecord?.tripRoutes ?? []), ...completedTrips]

  const completeTrip = () => {
    if (selectedRouteNames.length === 0) {
      return
    }

    setCompletedTrips((currentTrips) => [...currentTrips, selectedRouteNames])
    setSelectedRouteNames([])
  }

  const finishTurn = () => {
    if (completedTrips.length === 0) {
      return
    }

    setDayHistory((currentHistory) => {
      const existingToday = currentHistory.find((record) => record.date === todayKey)

      if (existingToday) {
        return currentHistory.map((record) =>
          record.date === todayKey
            ? {
                ...record,
                orders: record.orders + completedRoutes.length,
                trips: record.trips + totalTrips,
                value: record.value + totalWithDailyFee,
                tripRoutes: [...record.tripRoutes, ...completedTrips],
              }
            : record,
        )
      }

      return [
        ...currentHistory,
        {
          date: todayKey,
          orders: completedRoutes.length,
          trips: totalTrips,
          value: totalWithDailyFee,
          tripRoutes: completedTrips,
        },
      ]
    })
    setCompletedTrips([])
    setSelectedRouteNames([])
  }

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
            <Metric label="Pedidos" value={completedRoutes.length} />
            <Metric label="Saídas" value={totalTrips} />
            <Metric label="Total" value={`R$ ${totalWithDailyFee.toFixed(2)}`} />
          </div>

          <div className="mt-5 border-t border-white/10 pt-4">
            <h3 className="mb-3 text-sm font-semibold text-violet-100">Bairros por saída</h3>
            {summaryTrips.length === 0 ? (
              <p className="text-sm text-violet-300">Nenhuma saída realizada hoje.</p>
            ) : (
              <div className="space-y-3">
                {summaryTrips.map((trip, index) => (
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

    if (activeSection === 'history') {
      return (
        <section className="rounded-2xl bg-[#2d1a43] p-4 shadow-lg shadow-black/20">
          <h2 className="mb-4 text-lg font-semibold text-white">Histórico</h2>
          <div className="space-y-3">
            {[
              todayRecord ?? { date: todayKey, orders: completedRoutes.length, trips: totalTrips, value: totalWithDailyFee },
              ...dayHistory.filter((record) => record.date !== todayKey),
              ...historyItems.map((item) => ({ ...item, date: item.label })),
            ].map(
              (item) => (
              <div key={item.date} className="rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-white">{item.date === todayKey ? 'Hoje' : item.date}</span>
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
            <span className="font-semibold text-white">R$ {currentTripTotal.toFixed(2)}</span>
          </div>
        </div>

        <button
          type="button"
          disabled={selectedRoutes.length === 0}
          onClick={completeTrip}
          className="mt-5 w-full rounded-xl bg-violet-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-violet-400 disabled:hover:bg-violet-500"
        >
          Entregar pedido
        </button>

        <button
          type="button"
          disabled={completedTrips.length === 0}
          onClick={finishTurn}
          className="mt-3 w-full rounded-xl border border-violet-300/40 px-4 py-3 text-sm font-semibold text-violet-100 transition hover:bg-white/10 disabled:hover:bg-transparent"
        >
          Turno finalizado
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
            aria-controls="main-menu"
            onClick={() => setIsMenuOpen(true)}
            className="flex size-10 items-center justify-center rounded-full bg-white/10 text-lg focus:outline-none focus:ring-2 focus:ring-violet-300"
          >
            ☰
          </button>

          <div className="rounded-full bg-white/10 px-3 py-2 text-xs font-semibold tracking-[0.2em] text-violet-200">
            APP ENTREGADOR
          </div>

          <button
            type="button"
            aria-label="Voltar para rotas"
            onClick={() => selectSection('routes')}
            className="flex size-10 items-center justify-center rounded-full bg-white/10 text-lg focus:outline-none focus:ring-2 focus:ring-violet-300"
          >
            🏠
          </button>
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
        <div
          className="fixed inset-0 z-10 overflow-y-auto bg-black/50"
          role="presentation"
          onClick={() => setIsMenuOpen(false)}
        >
          <aside
            id="main-menu"
            className="min-h-full w-[min(18rem,85vw)] bg-[#241331] p-5 shadow-2xl"
            aria-label="Menu principal"
            role="dialog"
            aria-modal="true"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-8 flex items-center justify-between">
              <span className="text-sm font-semibold tracking-[0.15em] text-violet-200">MENU</span>
              <button
                type="button"
                aria-label="Fechar menu"
                className="flex size-9 items-center justify-center rounded-full bg-white/10 text-lg focus:outline-none focus:ring-2 focus:ring-violet-300"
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
                  aria-current={activeSection === item.id ? 'page' : undefined}
                  className={`w-full rounded-xl px-3 py-3 text-left text-sm transition focus:outline-none focus:ring-2 focus:ring-violet-300 ${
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

function loadSelectedRoutes() {
  try {
    const savedRoutes = localStorage.getItem(STORAGE_KEY)
    const parsedRoutes: unknown = savedRoutes ? JSON.parse(savedRoutes) : []

    if (!Array.isArray(parsedRoutes)) {
      return []
    }

    return parsedRoutes.filter(
      (routeName): routeName is string =>
        typeof routeName === 'string' && ROUTES.some((route) => route.name === routeName),
    )
  } catch {
    return []
  }
}

function loadCompletedTrips(): string[][] {
  try {
    const savedTrips = localStorage.getItem(COMPLETED_TRIPS_STORAGE_KEY)
    const parsedTrips: unknown = savedTrips ? JSON.parse(savedTrips) : []

    if (!Array.isArray(parsedTrips)) {
      return []
    }

    return parsedTrips
      .filter((trip): trip is unknown[] => Array.isArray(trip))
      .map((trip) =>
        trip.filter(
          (routeName): routeName is string =>
            typeof routeName === 'string' && ROUTES.some((route) => route.name === routeName),
        ),
      )
      .filter((trip) => trip.length > 0)
  } catch {
    return []
  }
}

function getTodayKey() {
  return new Date().toISOString().slice(0, 10)
}

function loadDayHistory(): DayRecord[] {
  try {
    const savedHistory = localStorage.getItem(DAY_HISTORY_STORAGE_KEY)
    const parsedHistory: unknown = savedHistory ? JSON.parse(savedHistory) : []

    if (!Array.isArray(parsedHistory)) {
      return []
    }

    return parsedHistory
      .filter(
        (record): record is Omit<DayRecord, 'tripRoutes'> & { tripRoutes?: unknown } =>
          typeof record === 'object' &&
          record !== null &&
          typeof record.date === 'string' &&
          typeof record.orders === 'number' &&
          typeof record.trips === 'number' &&
          typeof record.value === 'number',
      )
      .map((record) => ({
        ...record,
        tripRoutes: Array.isArray(record.tripRoutes)
          ? record.tripRoutes.filter(
              (trip): trip is string[] =>
                Array.isArray(trip) &&
                trip.every((routeName) => typeof routeName === 'string' && ROUTES.some((route) => route.name === routeName)),
            )
          : [],
      }))
  } catch {
    return []
  }
}

function Metric({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 p-3">
      <div className="text-xs text-violet-200">{label}</div>
      <div className="mt-2 text-sm font-semibold text-white">{value}</div>
    </div>
  )
}