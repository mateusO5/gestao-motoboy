import { useEffect, useState } from 'react'

import { DAILY_FEE } from './data/routes'
import { ALL_ROUTES, getCompletedRoutes, getSelectedRoutes, PRIMARY_ROUTES, sumRouteValues, toggleRouteSelection } from './domain/routes'
import { HistorySection } from './features/history/HistorySection'
import { RoutesSection } from './features/routes/RoutesSection'
import {
  getTodayKey,
  loadCompletedTrips,
  loadDayHistory,
  loadSelectedRoutes,
  saveCompletedTrips,
  saveDayHistory,
  saveSelectedRoutes,
} from './features/routes/storage'
import { SummarySection } from './features/summary/SummarySection'
import type { DayRecord } from './types/history'

type Section = 'routes' | 'summary' | 'history'

const navigationItems: { id: Section; label: string }[] = [
  { id: 'routes', label: 'Rotas por bairro' },
  { id: 'summary', label: 'Resumo do dia' },
  { id: 'history', label: 'Histórico' },
]

export default function App() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [activeSection, setActiveSection] = useState<Section>('routes')
  const [selectedRouteNames, setSelectedRouteNames] = useState<string[]>(loadSelectedRoutes)
  const [completedTrips, setCompletedTrips] = useState<string[][]>(loadCompletedTrips)
  const [dayHistory, setDayHistory] = useState<DayRecord[]>(loadDayHistory)
  const [showAllRoutes, setShowAllRoutes] = useState(false)

  useEffect(() => saveSelectedRoutes(selectedRouteNames), [selectedRouteNames])
  useEffect(() => saveCompletedTrips(completedTrips), [completedTrips])
  useEffect(() => saveDayHistory(dayHistory), [dayHistory])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const visibleRoutes = showAllRoutes ? ALL_ROUTES : PRIMARY_ROUTES
  const selectedRoutes = getSelectedRoutes(selectedRouteNames)
  const completedRoutes = getCompletedRoutes(completedTrips)
  const totalCurrent = sumRouteValues(completedRoutes)
  const currentTripTotal = sumRouteValues(selectedRoutes)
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
    setSelectedRouteNames((currentNames) => toggleRouteSelection(currentNames, routeName))
  }

  const selectSection = (section: Section) => {
    setActiveSection(section)
    setIsMenuOpen(false)
  }

  const renderSection = () => {
    if (activeSection === 'summary') {
      return (
        <SummarySection
          orderCount={completedRoutes.length}
          tripCount={totalTrips}
          total={totalWithDailyFee}
          trips={summaryTrips}
        />
      )
    }

    if (activeSection === 'history') {
      return (
        <HistorySection
          todayKey={todayKey}
          todayRecord={
            todayRecord ?? {
              date: todayKey,
              orders: completedRoutes.length,
              trips: totalTrips,
              value: totalWithDailyFee,
              tripRoutes: [],
            }
          }
          dayHistory={dayHistory}
        />
      )
    }

    return (
      <RoutesSection
        visibleRoutes={visibleRoutes}
        selectedRouteNames={selectedRouteNames}
        currentTripTotal={currentTripTotal}
        hasCompletedTrips={completedTrips.length > 0}
        showAllRoutes={showAllRoutes}
        onToggleRoute={toggleRoute}
        onToggleShowAllRoutes={() => setShowAllRoutes((currentValue) => !currentValue)}
        onCompleteTrip={completeTrip}
        onFinishTurn={finishTurn}
      />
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
