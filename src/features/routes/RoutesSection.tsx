import { useEffect, useRef, useState } from 'react'

import { Message } from '../../components/Message'
import { formatCents } from '../../domain/money'
import { getAllRoutes, getPrimaryRoutes, getSelectedRoutes, sumRouteValueCents, toggleRouteSelection } from '../../domain/routes'
import { getErrorMessage } from '../../services/api/client'
import type { GestaoApi } from '../../services/api/gestaoApi'
import type { Deliverer, Route } from '../../types/api'

type RoutesSectionProps = {
  api: GestaoApi
  routes: Route[]
  deliverers: Deliverer[]
  selectedDelivererId: string | null
  onSelectDeliverer: (delivererId: string) => void
}

export function RoutesSection({ api, routes, deliverers, selectedDelivererId, onSelectDeliverer }: RoutesSectionProps) {
  const activeDeliverers = deliverers.filter((deliverer) => deliverer.active)
  const deliverer = activeDeliverers.find((item) => item.id === selectedDelivererId) ?? null

  const [selectedRouteIds, setSelectedRouteIds] = useState<string[]>([])
  const [loadingDraft, setLoadingDraft] = useState(selectedDelivererId !== null)
  const [draftAttempt, setDraftAttempt] = useState(0)
  const [showAllRoutes, setShowAllRoutes] = useState(false)
  const [busy, setBusy] = useState(false)
  const [draftError, setDraftError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  // Grava os rascunhos em ordem para que uma resposta antiga não sobrescreva uma seleção mais nova.
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve())

  const delivererId = deliverer?.id ?? null

  // O componente é remontado (via key) a cada troca de entregador, então o estado começa limpo.
  useEffect(() => {
    if (!delivererId) {
      return
    }

    let cancelled = false

    api
      .getDraft(delivererId)
      .then((routeIds) => {
        if (!cancelled) setSelectedRouteIds(routeIds.filter((id) => routes.some((route) => route.id === id)))
      })
      .catch((reason: unknown) => {
        if (!cancelled) setDraftError(`Não foi possível carregar o rascunho: ${getErrorMessage(reason)}`)
      })
      .finally(() => {
        if (!cancelled) setLoadingDraft(false)
      })

    return () => {
      cancelled = true
    }
  }, [api, routes, delivererId, draftAttempt])

  const retryDraft = () => {
    setDraftError(null)
    setLoadingDraft(true)
    setDraftAttempt((current) => current + 1)
  }

  const updateSelection = (routeIds: string[]) => {
    if (!delivererId) {
      return
    }

    setSelectedRouteIds(routeIds)
    setSuccess(null)
    saveQueue.current = saveQueue.current
      .then(() => api.saveDraft(delivererId, routeIds))
      .catch((reason: unknown) => setError(`Não foi possível salvar o rascunho: ${getErrorMessage(reason)}`))
  }

  const registerTrip = async () => {
    if (!deliverer || selectedRouteIds.length === 0) {
      return
    }

    setBusy(true)
    setError(null)
    setSuccess(null)

    try {
      await saveQueue.current
      const trip = await api.registerTrip(deliverer.id, selectedRouteIds)
      setSelectedRouteIds([])
      setSuccess(
        `Saída registrada para ${deliverer.name}: ${trip.routes.length} pedidos, ${formatCents(trip.valueCents)}.` +
          (trip.allowanceApplied ? ' A diária do dia foi aplicada.' : ''),
      )
    } catch (reason) {
      setError(`${getErrorMessage(reason)} A seleção foi mantida para uma nova tentativa.`)
    } finally {
      setBusy(false)
    }
  }

  const visibleRoutes = showAllRoutes ? getAllRoutes(routes) : getPrimaryRoutes(routes)
  const selectedRoutes = getSelectedRoutes(routes, selectedRouteIds)
  const tripValueCents = sumRouteValueCents(selectedRoutes)
  const routesDisabled = !deliverer || loadingDraft || busy || draftError !== null

  return (
    <section aria-labelledby="routes-title" className="space-y-5">
      <div>
        <h2 id="routes-title" className="text-2xl font-semibold text-white">Rotas por bairro</h2>
        <p className="mt-1 text-sm text-violet-200">Escolha o entregador e selecione os bairros da saída.</p>
      </div>

      <div role="group" aria-label="Entregador da saída" className="flex flex-wrap gap-2">
        {activeDeliverers.length === 0 && <Message kind="info">Nenhum entregador ativo. Cadastre um na aba Entregadores.</Message>}
        {activeDeliverers.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item.id === delivererId}
            disabled={busy}
            onClick={() => onSelectDeliverer(item.id)}
            className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
              item.id === delivererId
                ? 'border-violet-300 bg-violet-500 text-white'
                : 'border-white/10 bg-white/5 text-violet-100 hover:bg-white/10'
            }`}
          >
            {item.name}
          </button>
        ))}
      </div>

      {error && <Message kind="error">{error}</Message>}
      {draftError && (
        <div className="flex flex-wrap items-center gap-3">
          <Message kind="error">{draftError}</Message>
          <button
            type="button"
            onClick={retryDraft}
            className="rounded-xl border border-violet-300/40 px-4 py-2 text-sm font-semibold text-violet-100 hover:bg-white/10"
          >
            Tentar novamente
          </button>
        </div>
      )}
      {success && <Message kind="success">{success}</Message>}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="rounded-2xl bg-[#2d1a43] p-5 shadow-lg shadow-black/20">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-semibold text-white">{showAllRoutes ? 'Todas as rotas' : 'Rotas prioritárias'}</h3>
            <button
              type="button"
              className="text-sm font-medium text-violet-200 underline-offset-2 hover:underline"
              onClick={() => setShowAllRoutes((current) => !current)}
            >
              {showAllRoutes ? 'Ver prioritárias' : 'Ver todas as rotas'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-4">
            {visibleRoutes.map((route) => {
              const selected = selectedRouteIds.includes(route.id)
              return (
                <button
                  key={route.id}
                  type="button"
                  aria-pressed={selected}
                  disabled={routesDisabled}
                  onClick={() => updateSelection(toggleRouteSelection(selectedRouteIds, route.id))}
                  className={`rounded-xl border px-3 py-3 text-left transition hover:bg-white/10 ${
                    selected ? 'border-violet-300 bg-violet-500/30' : 'border-white/10 bg-white/5'
                  }`}
                >
                  <div className="text-xs text-violet-200">{route.name}</div>
                  <div className="mt-1 flex items-center justify-between text-lg font-semibold text-white">
                    <span>{formatCents(route.valueCents)}</span>
                    {selected && <span aria-hidden="true" className="text-sm">✓</span>}
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        <aside aria-label="Saída em andamento" className="h-fit space-y-4 rounded-2xl bg-[#2d1a43] p-5 shadow-lg shadow-black/20 xl:sticky xl:top-6">
          <div className="rounded-xl border border-violet-300/40 bg-violet-500/20 px-4 py-3">
            <div className="text-xs text-violet-200">Entregador selecionado</div>
            <div className="text-lg font-semibold text-white">{deliverer?.name ?? 'Nenhum — selecione acima'}</div>
          </div>

          {loadingDraft && <Message kind="info">Carregando rascunho…</Message>}

          {selectedRoutes.length === 0 ? (
            <p className="text-sm text-violet-200">Nenhum bairro selecionado.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {selectedRoutes.map((route) => (
                <li key={route.id} className="flex justify-between text-violet-100">
                  <span>{route.name}</span>
                  <span>{formatCents(route.valueCents)}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="space-y-2 border-t border-white/10 pt-3 text-sm text-violet-200">
            <div className="flex justify-between">
              <span>Pedidos</span>
              <span className="font-semibold text-white">{selectedRoutes.length}</span>
            </div>
            <div className="flex justify-between">
              <span>Valor da saída</span>
              <span className="text-xl font-bold text-white">{formatCents(tripValueCents)}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={routesDisabled || selectedRoutes.length === 0}
            onClick={registerTrip}
            className="w-full rounded-xl bg-violet-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-violet-400 disabled:hover:bg-violet-500"
          >
            {busy ? 'Registrando…' : 'Registrar saída'}
          </button>
          <button
            type="button"
            disabled={routesDisabled || selectedRoutes.length === 0}
            onClick={() => updateSelection([])}
            className="w-full rounded-xl border border-violet-300/40 px-4 py-3 text-sm font-semibold text-violet-100 transition hover:bg-white/10 disabled:hover:bg-transparent"
          >
            Limpar seleção
          </button>
        </aside>
      </div>
    </section>
  )
}
