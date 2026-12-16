import { useCallback, useEffect, useMemo, useState } from 'react'

import { Message } from '../../components/Message'
import { createGestaoApi } from '../../services/api/gestaoApi'
import { ApiError, getErrorMessage } from '../../services/api/client'
import type { Deliverer, Route, Session } from '../../types/api'
import { DeliverersSection } from '../deliverers/DeliverersSection'
import { ReportsSection } from '../reports/ReportsSection'
import { RoutesSection } from '../routes/RoutesSection'
import { SummarySection } from '../summary/SummarySection'

type Section = 'routes' | 'summary' | 'reports' | 'deliverers'

type AppShellProps = {
  session: Session
  onLogout: () => void
  onSessionExpired: () => void
}

const navigationItems: { id: Section; label: string }[] = [
  { id: 'routes', label: 'Rotas' },
  { id: 'summary', label: 'Resumo' },
  { id: 'reports', label: 'Relatórios' },
  { id: 'deliverers', label: 'Entregadores' },
]

export function AppShell({ session, onLogout, onSessionExpired }: AppShellProps) {
  const api = useMemo(() => createGestaoApi(onSessionExpired), [onSessionExpired])
  const [activeSection, setActiveSection] = useState<Section>('routes')
  const [routes, setRoutes] = useState<Route[]>([])
  const [deliverers, setDeliverers] = useState<Deliverer[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [selectedDelivererId, setSelectedDelivererId] = useState<string | null>(null)
  const [logoutError, setLogoutError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    Promise.all([api.getRoutes(), api.getDeliverers()])
      .then(([loadedRoutes, loadedDeliverers]) => {
        if (!cancelled) {
          setRoutes(loadedRoutes)
          setDeliverers(loadedDeliverers)
        }
      })
      .catch((reason: unknown) => !cancelled && setError(getErrorMessage(reason)))
      .finally(() => !cancelled && setLoading(false))

    return () => {
      cancelled = true
    }
  }, [api, attempt])

  const retryLoading = () => {
    setLoading(true)
    setError(null)
    setAttempt((current) => current + 1)
  }

  // Um entregador desativado deixa de ser a seleção da tela de rotas.
  const activeDelivererId = deliverers.some((item) => item.id === selectedDelivererId && item.active)
    ? selectedDelivererId
    : null

  const reloadDeliverers = useCallback(async () => {
    setDeliverers(await api.getDeliverers())
  }, [api])

  const handleLogout = async () => {
    setLogoutError(null)
    try {
      await api.logout()
      onLogout()
    } catch (reason) {
      if (!(reason instanceof ApiError && reason.statusCode === 401)) {
        setLogoutError(getErrorMessage(reason))
      }
    }
  }

  const renderContent = () => {
    if (error) {
      return (
        <div className="space-y-3">
          <Message kind="error">{error}</Message>
          <button
            type="button"
            onClick={retryLoading}
            className="rounded-xl bg-violet-500 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-400"
          >
            Tentar novamente
          </button>
        </div>
      )
    }

    if (loading) {
      return <Message kind="info">Carregando dados…</Message>
    }

    switch (activeSection) {
      case 'summary':
        return <SummarySection api={api} deliverers={deliverers} routes={routes} />
      case 'reports':
        return <ReportsSection api={api} deliverers={deliverers} routes={routes} />
      case 'deliverers':
        return <DeliverersSection api={api} deliverers={deliverers} onChanged={reloadDeliverers} />
      default:
        return (
          <RoutesSection
            key={activeDelivererId}
            api={api}
            routes={routes}
            deliverers={deliverers}
            selectedDelivererId={activeDelivererId}
            onSelectDeliverer={setSelectedDelivererId}
          />
        )
    }
  }

  return (
    <div className="min-h-screen bg-[#1c1028] text-white lg:flex">
      <aside className="flex flex-col gap-4 bg-[#241331] p-4 lg:min-h-screen lg:w-64 lg:shrink-0 lg:p-6">
        <p className="text-xs font-semibold tracking-[0.2em] text-violet-200">GESTÃO MOTOBOY</p>

        <nav aria-label="Navegação principal" className="flex gap-2 overflow-x-auto lg:flex-col">
          {navigationItems.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={activeSection === item.id ? 'page' : undefined}
              onClick={() => setActiveSection(item.id)}
              className={`rounded-xl px-4 py-3 text-left text-sm transition ${
                activeSection === item.id ? 'bg-violet-500 font-semibold text-white' : 'text-violet-100 hover:bg-white/10'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center justify-between gap-3 text-sm lg:mt-auto lg:flex-col lg:items-start">
          <span className="text-violet-200">Administrador: <strong className="text-white">{session.admin.login}</strong></span>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-xl border border-violet-300/40 px-4 py-2 font-semibold text-violet-100 hover:bg-white/10"
          >
            Sair
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 space-y-4 p-4 lg:p-8">
        {logoutError && <Message kind="error">{logoutError}</Message>}
        {renderContent()}
      </main>
    </div>
  )
}
