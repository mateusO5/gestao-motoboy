import type { GestaoApi } from '../../services/api/gestaoApi'
import type { Deliverer, Route } from '../../types/api'
import { ReportDashboard } from './ReportDashboard'

type ReportsSectionProps = {
  api: GestaoApi
  deliverers: Deliverer[]
  routes: Route[]
}

export function ReportsSection({ api, deliverers, routes }: ReportsSectionProps) {
  return <ReportDashboard api={api} deliverers={deliverers} routes={routes} mode="reports" />
}
