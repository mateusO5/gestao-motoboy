import { useEffect, useRef, useState } from 'react'
import { Moon, Sun } from 'lucide-react'

import { Message } from '../../components/Message'
import { formatCents } from '../../domain/money'
import {
  addRoute,
  countOrders,
  countRoute,
  getAllRoutes,
  getPrimaryRoutes,
  getSelectedRoutes,
  removeRoute,
  sumRouteValueCents,
} from '../../domain/routes'
import { getErrorMessage } from '../../services/api/client'
import type { GestaoApi } from '../../services/api/gestaoApi'
import type { Deliverer, Route, WorkShift } from '../../types/api'
import { AllowanceCard } from './AllowanceCard'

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
  const [savingDraft, setSavingDraft] = useState(false)
  const [draftAttempt, setDraftAttempt] = useState(0)
  const [showAllRoutes, setShowAllRoutes] = useState(false)
  const [busy, setBusy] = useState(false)
  const [draftError, setDraftError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [shift, setShift] = useState<WorkShift>('night')
  const [earlyEntry, setEarlyEntry] = useState(false)
  // Grava os rascunhos em ordem para que uma resposta antiga não sobrescreva uma seleção mais nova.
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve())
  const pendingDraftSaves = useRef(0)
  const latestDraftSave = useRef(0)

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
    setError(null)
    setSuccess(null)
    const saveSequence = ++latestDraftSave.current
    pendingDraftSaves.current += 1
    setSavingDraft(true)
    saveQueue.current = saveQueue.current
      .then(() => api.saveDraft(delivererId, routeIds))
      .catch((reason: unknown) => {
        if (saveSequence === latestDraftSave.current) {
          setError(`Não foi possível salvar o rascunho: ${getErrorMessage(reason)}`)
        }
      })
      .finally(() => {
        pendingDraftSaves.current -= 1
        if (pendingDraftSaves.current === 0) setSavingDraft(false)
      })
  }

  const selectShift = (nextShift: WorkShift) => {
    setShift(nextShift)
    if (nextShift !== 'night') setEarlyEntry(false)
  }

  const registerTrip = async () => {
    if (!deliverer || orderCount === 0) {
      return
    }

    setBusy(true)
    setError(null)
    setSuccess(null)

    try {
      await saveQueue.current
      const trip = await api.registerTrip(deliverer.id, selectedRouteIds, shift, earlyEntry)
      setSelectedRouteIds([])
      setSuccess(
        `Saída registrada para ${deliverer.name}: ${trip.routes.length} pedidos, ${formatCents(trip.valueCents)}.` +
          (trip.allowanceApplied ? ' A diária do turno foi aplicada.' : '') +
          (trip.earlyEntryBonusApplied ? ' Adicional de R$ 10,00 aplicado.' : ''),
      )
    } catch (reason) {
      setError(`${getErrorMessage(reason)} A seleção foi mantida para uma nova tentativa.`)
    } finally {
      setBusy(false)
    }
  }

  const visibleRoutes = showAllRoutes ? getAllRoutes(routes) : getPrimaryRoutes(routes)
  const selectedRoutes = getSelectedRoutes(routes, selectedRouteIds)
  const orderCount = countOrders(selectedRoutes)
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
            disabled={busy || savingDraft}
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

      {deliverer && <AllowanceCard api={api} delivererId={deliverer.id} delivererName={deliverer.name} />}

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
              const quantity = countRoute(selectedRouteIds, route.id)
              return (
                <div
                  key={route.id}
                  className={`rounded-xl border px-3 py-3 transition ${
                    quantity > 0 ? 'border-violet-300 bg-violet-500/30' : 'border-white/10 bg-white/5'
                  }`}
                >
                  <button
                    type="button"
                    disabled={routesDisabled}
                    aria-label={`Adicionar ${route.name}`}
                    onClick={() => updateSelection(addRoute(selectedRouteIds, route.id))}
                    className="block w-full text-left hover:opacity-80"
                  >
                    <div className="text-xs text-violet-200">{route.name}</div>
                    <div className="mt-1 text-lg font-semibold text-white">{formatCents(route.valueCents)}</div>
                  </button>

                  {quantity > 0 && (
                    <div className="mt-2 flex items-center justify-between rounded-lg bg-black/20 px-1 py-1">
                      <button
                        type="button"
                        disabled={routesDisabled}
                        aria-label={`Diminuir ${route.name}`}
                        onClick={() => updateSelection(removeRoute(selectedRouteIds, route.id))}
                        className="h-8 w-8 rounded-md text-lg font-bold text-white hover:bg-white/10"
                      >
                        −
                      </button>
                      <span aria-live="polite" className="text-sm font-semibold text-white">
                        {quantity}×
                      </span>
                      <button
                        type="button"
                        disabled={routesDisabled}
                        aria-label={`Aumentar ${route.name}`}
                        onClick={() => updateSelection(addRoute(selectedRouteIds, route.id))}
                        className="h-8 w-8 rounded-md text-lg font-bold text-white hover:bg-white/10"
                      >
                        +
                      </button>
                    </div>
                  )}
                </div>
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
              {selectedRoutes.map(({ route, quantity, valueCents }) => (
                <li key={route.id} className="flex justify-between text-violet-100">
                  <span>{quantity > 1 ? `× ${route.name}` : route.name}</span>
                  <span>{formatCents(valueCents)}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="space-y-2 border-t border-white/10 pt-3 text-sm text-violet-200">
            <div className="flex justify-between">
              <span>Pedidos</span>
              <span className="font-semibold text-white">{orderCount}</span>
            </div>
            <div className="flex justify-between">
              <span>Valor da saída</span>
              <span className="text-xl font-bold text-white">{formatCents(tripValueCents)}</span>
            </div>
          </div>

          <fieldset className="space-y-3">
            <legend className="mb-2 text-sm font-medium text-violet-200">Turno da saída</legend>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
              <label className="block cursor-pointer">
                <input
                  type="radio"
                  name="trip-shift"
                  value="afternoon"
                  checked={shift === 'afternoon'}
                  onChange={() => selectShift('afternoon')}
                  className="peer sr-only"
                />
                <span
                  className={`flex min-h-24 items-start justify-between gap-3 rounded-2xl border p-4 transition peer-focus-visible:ring-2 peer-focus-visible:ring-violet-300 ${
                    shift === 'afternoon'
                      ? 'border-violet-300 bg-violet-500/20 ring-1 ring-violet-300/50'
                      : 'border-white/10 bg-white/5 hover:border-violet-300/50 hover:bg-white/10'
                  }`}
                >
                  <span className="flex items-start gap-3">
                    <Sun aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
                    <span>
                      <span className="block text-sm font-semibold text-white">Turno da tarde</span>
                      <span className="mt-1 block text-xs text-violet-200">11h às 16h</span>
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                      shift === 'afternoon' ? 'border-violet-200 bg-violet-300' : 'border-white/30'
                    }`}
                  >
                    {shift === 'afternoon' && <span className="h-1.5 w-1.5 rounded-full bg-[#1c1028]" />}
                  </span>
                </span>
              </label>

              <div className="space-y-3">
                <label className="block cursor-pointer">
                  <input
                    type="radio"
                    name="trip-shift"
                    value="night"
                    checked={shift === 'night'}
                    onChange={() => selectShift('night')}
                    className="peer sr-only"
                  />
                  <span
                    className={`flex min-h-24 items-start justify-between gap-3 rounded-2xl border p-4 transition peer-focus-visible:ring-2 peer-focus-visible:ring-violet-300 ${
                      shift === 'night'
                        ? 'border-violet-300 bg-violet-500/20 ring-1 ring-violet-300/50'
                        : 'border-white/10 bg-white/5 hover:border-violet-300/50 hover:bg-white/10'
                    }`}
                  >
                    <span className="flex items-start gap-3">
                      <Moon aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-violet-300" />
                      <span>
                        <span className="block text-sm font-semibold text-white">Turno da noite</span>
                        <span className="mt-1 block text-xs leading-relaxed text-violet-200">
                          17h às 22h15 (seg. a qui.)<br />
                          17h às 22h30 (sex. a dom.)
                        </span>
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        shift === 'night' ? 'border-violet-200 bg-violet-300' : 'border-white/30'
                      }`}
                    >
                      {shift === 'night' && <span className="h-1.5 w-1.5 rounded-full bg-[#1c1028]" />}
                    </span>
                  </span>
                </label>

                {shift === 'night' && (
                  <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/10 px-3 py-3 transition hover:bg-white/5">
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-violet-100">Entrada antecipada</span>
                      <span className="mt-1 block text-xs leading-relaxed text-violet-300">
                        Chegada às 16h • Adicional de R$ 10,00 na diária
                      </span>
                    </span>
                    <span className="relative inline-flex shrink-0">
                      <input
                        type="checkbox"
                        checked={earlyEntry}
                        onChange={(event) => setEarlyEntry(event.target.checked)}
                        aria-label="Entrada antecipada"
                        className="peer sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className={`flex h-6 w-11 items-center rounded-full p-0.5 transition peer-focus-visible:ring-2 peer-focus-visible:ring-violet-300 ${
                          earlyEntry ? 'bg-violet-400' : 'bg-white/20'
                        }`}
                      >
                        <span
                          className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
                            earlyEntry ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </span>
                    </span>
                  </label>
                )}
              </div>
            </div>
          </fieldset>

          <button
            type="button"
            disabled={routesDisabled || orderCount === 0}
            onClick={registerTrip}
            className="w-full rounded-xl bg-violet-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-violet-400 disabled:hover:bg-violet-500"
          >
            {busy ? 'Registrando…' : 'Registrar saída'}
          </button>
          <button
            type="button"
            disabled={routesDisabled || orderCount === 0}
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
