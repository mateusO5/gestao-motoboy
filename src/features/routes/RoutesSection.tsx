import type { RouteValue } from '../../types/routes'

type RoutesSectionProps = {
  visibleRoutes: RouteValue[]
  selectedRouteNames: string[]
  currentTripTotal: number
  hasCompletedTrips: boolean
  showAllRoutes: boolean
  onToggleRoute: (routeName: string) => void
  onToggleShowAllRoutes: () => void
  onCompleteTrip: () => void
  onFinishTurn: () => void
}

export function RoutesSection({
  visibleRoutes,
  selectedRouteNames,
  currentTripTotal,
  hasCompletedTrips,
  showAllRoutes,
  onToggleRoute,
  onToggleShowAllRoutes,
  onCompleteTrip,
  onFinishTurn,
}: RoutesSectionProps) {
  return (
    <section className="rounded-2xl bg-[#2d1a43] p-4 shadow-lg shadow-black/20">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">
          {showAllRoutes ? 'Todas as rotas' : 'Rotas prioritárias'}
        </h2>
        <button
          type="button"
          className="text-xs font-medium text-violet-200"
          onClick={onToggleShowAllRoutes}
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
            onClick={() => onToggleRoute(route.name)}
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
          <span className="font-semibold text-white">{selectedRouteNames.length} pedidos</span>
        </div>
        <div className="mt-2 flex items-center justify-between">
          <span>Valor da saída</span>
          <span className="font-semibold text-white">R$ {currentTripTotal.toFixed(2)}</span>
        </div>
      </div>

      <button
        type="button"
        disabled={selectedRouteNames.length === 0}
        onClick={onCompleteTrip}
        className="mt-5 w-full rounded-xl bg-violet-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-violet-400 disabled:hover:bg-violet-500"
      >
        Entregar pedido
      </button>

      <button
        type="button"
        disabled={!hasCompletedTrips}
        onClick={onFinishTurn}
        className="mt-3 w-full rounded-xl border border-violet-300/40 px-4 py-3 text-sm font-semibold text-violet-100 transition hover:bg-white/10 disabled:hover:bg-transparent"
      >
        Turno finalizado
      </button>
    </section>
  )
}
