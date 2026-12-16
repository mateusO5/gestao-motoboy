import type { GestaoApi } from '../../services/api/gestaoApi'
import type { Deliverer, Route } from '../../types/api'
import { ReportDashboard } from '../reports/ReportDashboard'

type SummarySectionProps = {
  api: GestaoApi
  deliverers: Deliverer[]
  routes: Route[]
}

export function SummarySection({ api, deliverers, routes }: SummarySectionProps) {
  return <ReportDashboard api={api} deliverers={deliverers} routes={routes} mode="summary" />
}
