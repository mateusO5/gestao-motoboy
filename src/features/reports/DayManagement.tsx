import { useEffect, useState, type FormEvent } from 'react'

import { Message } from '../../components/Message'
import { formatCents, parseMoneyToCents } from '../../domain/money'
import { BUSINESS_TIME_ZONE, getTodayKey } from '../../domain/dates'
import { getErrorMessage } from '../../services/api/client'
import type { GestaoApi } from '../../services/api/gestaoApi'
import type {
  DailyAllowanceRecord,
  Deliverer,
  ReportShift,
  ReportTrip,
  Route,
  WorkShift,
} from '../../types/api'

type DayManagementProps = {
  api: GestaoApi
  date: string
  delivererId?: string
  deliverers: Deliverer[]
  routes: Route[]
  onChanged: () => void
}

type RouteValueDraft = { id: string; routeId: string; name: string; value: string }

const fieldClassName = 'mt-1 block w-full rounded-xl border border-white/10 bg-[#1c1028] px-3 py-2 text-white'
const secondaryButtonClassName =
  'rounded-xl border border-violet-300/40 px-3 py-2 text-sm font-semibold text-violet-100 hover:bg-white/10'

function moneyText(valueCents: number) {
  return (valueCents / 100).toFixed(2).replace('.', ',')
}

function shiftLabel(shift: ReportShift) {
  if (shift === 'afternoon') return 'Tarde'
  if (shift === 'night') return 'Noite'
  return 'Turno não informado'
}

function TripForm({
  api,
  trip,
  date,
  deliverers,
  routes,
  onClose,
  onSaved,
}: {
  api: GestaoApi
  trip: ReportTrip | null
  date: string
  deliverers: Deliverer[]
  routes: Route[]
  onClose: () => void
  onSaved: () => void
}) {
  const [delivererId, setDelivererId] = useState(trip?.delivererId ?? deliverers.find((item) => item.active)?.id ?? '')
  const [tripDate, setTripDate] = useState(trip?.date ?? date)
  const [shift, setShift] = useState<WorkShift>(trip?.shift === 'night' ? 'night' : 'afternoon')
  const [earlyEntry, setEarlyEntry] = useState(false)
  const [routeDrafts, setRouteDrafts] = useState<RouteValueDraft[]>(
    trip?.routes.map((route) => ({
      id: route.id,
      routeId: route.routeId,
      name: route.name,
      value: moneyText(route.valueCents),
    })) ?? [],
  )
  const [newRouteId, setNewRouteId] = useState(routes[0]?.id ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const addRoute = () => {
    const route = routes.find((item) => item.id === newRouteId)
    if (!route) return
    setRouteDrafts((current) => [
      ...current,
      { id: '', routeId: route.id, name: route.name, value: moneyText(route.valueCents) },
    ])
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    if (!delivererId || routeDrafts.length === 0) {
      setError('Selecione um entregador e inclua ao menos uma rota.')
      return
    }

    const parsedRoutes: Array<Omit<RouteValueDraft, 'value'> & { valueCents: number | null }> = routeDrafts.map(
      ({ value, ...route }) => ({ ...route, valueCents: parseMoneyToCents(value) }),
    )
    const validRoutes = parsedRoutes.filter(
      (route): route is Omit<RouteValueDraft, 'value'> & { valueCents: number } => route.valueCents !== null,
    )
    if (validRoutes.length !== parsedRoutes.length) {
      setError('Informe valores válidos para todas as rotas.')
      return
    }

    setBusy(true)
    try {
      if (trip) {
        if (parsedRoutes.some((route) => !route.id)) {
          setError('Para incluir uma nova rota, use Adicionar saída.')
          return
        }
        await api.updateTrip(trip.id, {
          delivererId,
          date: tripDate,
          shift,
          routes: validRoutes.map((route) => ({ id: route.id, valueCents: route.valueCents })),
        })
      } else {
        await api.registerTrip(
          delivererId,
          routeDrafts.map((route) => route.routeId),
          shift,
          earlyEntry,
          tripDate,
        )
      }
      onSaved()
      onClose()
    } catch (reason) {
      setError(getErrorMessage(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/70 p-4" role="presentation">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="trip-editor-title"
        className="my-auto max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/10 bg-[#241331] p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 id="trip-editor-title" className="text-xl font-semibold text-white">
            {trip ? 'Editar saída e rotas' : 'Adicionar saída'}
          </h3>
          <button type="button" onClick={onClose} aria-label="Fechar" className={secondaryButtonClassName}>×</button>
        </div>
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-sm text-violet-200">
              Entregador
              <select value={delivererId} onChange={(event) => setDelivererId(event.target.value)} className={fieldClassName}>
                <option value="">Selecione</option>
                {deliverers.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}{item.active ? '' : ' (inativo)'}</option>
                ))}
              </select>
            </label>
            <label className="text-sm text-violet-200">
              Data
              <input type="date" value={tripDate} max={getTodayKey()} onChange={(event) => setTripDate(event.target.value)} className={fieldClassName} />
            </label>
            <label className="text-sm text-violet-200">
              Turno
              <select value={shift} onChange={(event) => setShift(event.target.value as WorkShift)} className={fieldClassName}>
                <option value="afternoon">Tarde</option>
                <option value="night">Noite</option>
              </select>
            </label>
          </div>

          {!trip && shift === 'night' && (
            <label className="flex items-start gap-2 text-sm text-violet-100">
              <input type="checkbox" checked={earlyEntry} onChange={(event) => setEarlyEntry(event.target.checked)} className="mt-1 accent-violet-400" />
              Início antecipado às 16h (adicional de R$ 10,00 uma vez na diária do turno)
            </label>
          )}

          <div className="space-y-2">
            <h4 className="font-semibold text-white">Rotas da saída</h4>
            {routeDrafts.map((route, index) => (
              <div key={route.id || `${route.routeId}-${index}`} className="grid grid-cols-[1fr_8rem_auto] items-end gap-2">
                <div className="text-sm text-violet-100">{route.name}</div>
                <label className="text-xs text-violet-200">
                  Valor (R$)
                  <input
                    inputMode="decimal"
                    value={route.value}
                    onChange={(event) => setRouteDrafts((current) => current.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, value: event.target.value } : item,
                    ))}
                    className={fieldClassName}
                  />
                </label>
                <button
                  type="button"
                  aria-label={`Remover rota ${route.name}`}
                  disabled={Boolean(trip && routeDrafts.length === 1)}
                  onClick={() => setRouteDrafts((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                  className={secondaryButtonClassName}
                >
                  Remover
                </button>
              </div>
            ))}
            {!trip && (
              <div className="flex flex-wrap gap-2">
                <select value={newRouteId} onChange={(event) => setNewRouteId(event.target.value)} className={`${fieldClassName} min-w-48 flex-1`}>
                  {routes.map((route) => <option key={route.id} value={route.id}>{route.name} · {formatCents(route.valueCents)}</option>)}
                </select>
                <button type="button" onClick={addRoute} className={secondaryButtonClassName}>Incluir rota</button>
              </div>
            )}
          </div>

          {error && <Message kind="error">{error}</Message>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className={secondaryButtonClassName}>Cancelar</button>
            <button type="submit" disabled={busy} className="rounded-xl bg-violet-500 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-400">
              {busy ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

function AllowanceForm({
  api,
  allowance,
  deliverers,
  onClose,
  onSaved,
}: {
  api: GestaoApi
  allowance: DailyAllowanceRecord
  deliverers: Deliverer[]
  onClose: () => void
  onSaved: () => void
}) {
  const [delivererId, setDelivererId] = useState(allowance.delivererId)
  const [date, setDate] = useState(allowance.date)
  const [shift, setShift] = useState<ReportShift>(allowance.shift)
  const [value, setValue] = useState(moneyText(allowance.valueCents))
  const [earlyEntry, setEarlyEntry] = useState(allowance.earlyEntry)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async (event: FormEvent) => {
    event.preventDefault()
    const valueCents = parseMoneyToCents(value)
    if (valueCents === null || !delivererId) {
      setError('Informe um entregador e um valor válido.')
      return
    }
    if (earlyEntry && shift !== 'night') {
      setError('O adicional só pode ser aplicado ao turno da noite.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await api.updateAllowance(allowance.id, { delivererId, date, shift, valueCents, earlyEntry })
      onSaved()
      onClose()
    } catch (reason) {
      setError(getErrorMessage(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/70 p-4" role="presentation">
      <section role="dialog" aria-modal="true" aria-labelledby="allowance-editor-title" className="my-auto w-full max-w-xl rounded-2xl border border-white/10 bg-[#241331] p-5 shadow-2xl">
        <h3 id="allowance-editor-title" className="mb-4 text-xl font-semibold text-white">Editar diária</h3>
        <form onSubmit={save} className="space-y-4">
          <label className="block text-sm text-violet-200">
            Entregador
            <select value={delivererId} onChange={(event) => setDelivererId(event.target.value)} className={fieldClassName}>
              {deliverers.map((item) => <option key={item.id} value={item.id}>{item.name}{item.active ? '' : ' (inativo)'}</option>)}
            </select>
          </label>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-sm text-violet-200">Data<input type="date" value={date} max={getTodayKey()} onChange={(event) => setDate(event.target.value)} className={fieldClassName} /></label>
            <label className="text-sm text-violet-200">
              Turno
              <select value={shift} onChange={(event) => setShift(event.target.value as ReportShift)} className={fieldClassName}>
                <option value="afternoon">Tarde</option>
                <option value="night">Noite</option>
                <option value="unassigned">Não informado</option>
              </select>
            </label>
            <label className="text-sm text-violet-200">Valor base (R$)<input inputMode="decimal" value={value} onChange={(event) => setValue(event.target.value)} className={fieldClassName} /></label>
          </div>
          <label className="flex items-center gap-2 text-sm text-violet-100">
            <input type="checkbox" checked={earlyEntry} onChange={(event) => setEarlyEntry(event.target.checked)} className="accent-violet-400" />
            Início antecipado às 16h (+ R$ 10,00)
          </label>
          {error && <Message kind="error">{error}</Message>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className={secondaryButtonClassName}>Cancelar</button>
            <button type="submit" disabled={busy} className="rounded-xl bg-violet-500 px-4 py-2 text-sm font-semibold text-white">{busy ? 'Salvando…' : 'Salvar diária'}</button>
          </div>
        </form>
      </section>
    </div>
  )
}

export function DayManagement({ api, date, delivererId, deliverers, routes, onChanged }: DayManagementProps) {
  const [details, setDetails] = useState<{
    key: string
    trips: ReportTrip[]
    allowances: DailyAllowanceRecord[]
    error: string | null
  }>({ key: '', trips: [], allowances: [], error: null })
  const [mutationError, setMutationError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [editingTrip, setEditingTrip] = useState<ReportTrip | null>(null)
  const [editingAllowance, setEditingAllowance] = useState<DailyAllowanceRecord | null>(null)
  const [addingTrip, setAddingTrip] = useState(false)
  const detailsKey = `${date}|${delivererId ?? ''}|${attempt}`
  const loading = details.key !== detailsKey
  const trips = loading ? [] : details.trips
  const allowances = loading ? [] : details.allowances
  const error = loading ? null : details.error

  useEffect(() => {
    let cancelled = false
    api.getDayDetails(date, delivererId)
      .then((result) => !cancelled && setDetails({ key: detailsKey, ...result, error: null }))
      .catch((reason: unknown) =>
        !cancelled && setDetails({ key: detailsKey, trips: [], allowances: [], error: getErrorMessage(reason) }),
      )
    return () => { cancelled = true }
  }, [api, date, delivererId, attempt, detailsKey])

  const refresh = () => {
    setAttempt((current) => current + 1)
    onChanged()
  }

  const removeTrip = async (trip: ReportTrip) => {
    if (!window.confirm(`Excluir a saída de ${trip.delivererName} em ${trip.date}, com ${trip.routes.length} rota(s)?`)) return
    try {
      await api.deleteTrip(trip.id)
      setMutationError(null)
      refresh()
    } catch (reason) {
      setMutationError(getErrorMessage(reason))
    }
  }

  const removeAllowance = async (allowance: DailyAllowanceRecord) => {
    if (!window.confirm(`Excluir a diária de ${allowance.delivererName} (${shiftLabel(allowance.shift)}) em ${allowance.date}?`)) return
    try {
      await api.deleteAllowance(allowance.id)
      setMutationError(null)
      refresh()
    } catch (reason) {
      setMutationError(getErrorMessage(reason))
    }
  }

  return (
    <section aria-labelledby="day-management-title" className="space-y-4 rounded-2xl border border-white/10 bg-[#241331] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 id="day-management-title" className="text-lg font-semibold text-white">Rotas e diárias · {date}</h3>
          <p className="text-sm text-violet-200">Edite os registros; os totais do Resumo e dos Relatórios serão recalculados.</p>
        </div>
        <button type="button" onClick={() => setAddingTrip(true)} className="rounded-xl bg-violet-500 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-400">
          Adicionar saída
        </button>
      </div>

      {error && <Message kind="error">{error}</Message>}
      {mutationError && <Message kind="error">{mutationError}</Message>}
      {loading ? <Message kind="info">Carregando rotas e diárias…</Message> : (
        <>
          <div className="space-y-3">
            <h4 className="font-semibold text-violet-100">Rotas registradas ({trips.reduce((sum, trip) => sum + trip.routes.length, 0)})</h4>
            {trips.length === 0 ? <p className="text-sm text-violet-300">Nenhuma rota registrada neste dia.</p> : trips.map((trip) => (
              <article key={trip.id} className="rounded-xl border border-white/10 bg-white/5 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-white">{trip.delivererName} · Turno {shiftLabel(trip.shift)}</p>
                    <p className="text-xs text-violet-300">
                      {new Intl.DateTimeFormat('pt-BR', { timeStyle: 'short', timeZone: BUSINESS_TIME_ZONE }).format(new Date(trip.registeredAt))}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setEditingTrip(trip)} className={secondaryButtonClassName}>Editar</button>
                    <button type="button" onClick={() => void removeTrip(trip)} className="rounded-xl border border-red-300/40 px-3 py-2 text-sm font-semibold text-red-100 hover:bg-red-500/15">Excluir saída</button>
                  </div>
                </div>
                <ul className="mt-3 space-y-1 text-sm text-violet-200">
                  {trip.routes.map((route) => (
                    <li key={route.id} className="flex justify-between gap-3">
                      <span>{route.name}</span><span>{formatCents(route.valueCents)}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 border-t border-white/10 pt-2 text-right font-semibold text-white">Total das rotas: {formatCents(trip.valueCents)}</p>
              </article>
            ))}
          </div>

          <div className="space-y-3">
            <h4 className="font-semibold text-violet-100">Diárias registradas ({allowances.length})</h4>
            {allowances.length === 0 ? <p className="text-sm text-violet-300">Nenhuma diária neste dia.</p> : allowances.map((allowance) => (
              <article key={allowance.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-4">
                <div>
                  <p className="font-semibold text-white">{allowance.delivererName} · {shiftLabel(allowance.shift)}</p>
                  <p className="text-sm text-violet-200">
                    Base {formatCents(allowance.valueCents)}
                    {allowance.earlyEntry ? ` · Entrada antecipada + ${formatCents(1000)}` : ''}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setEditingAllowance(allowance)} className={secondaryButtonClassName}>Editar diária</button>
                  <button type="button" onClick={() => void removeAllowance(allowance)} className="rounded-xl border border-red-300/40 px-3 py-2 text-sm font-semibold text-red-100 hover:bg-red-500/15">Excluir diária</button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {addingTrip && <TripForm api={api} trip={null} date={date} deliverers={deliverers} routes={routes} onClose={() => setAddingTrip(false)} onSaved={refresh} />}
      {editingTrip && <TripForm api={api} trip={editingTrip} date={date} deliverers={deliverers} routes={routes} onClose={() => setEditingTrip(null)} onSaved={refresh} />}
      {editingAllowance && <AllowanceForm api={api} allowance={editingAllowance} deliverers={deliverers} onClose={() => setEditingAllowance(null)} onSaved={refresh} />}
    </section>
  )
}
