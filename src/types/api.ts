export type Admin = {
  id: string
  login: string
}

export type Session = {
  token: string
  admin: Admin
}

export type Deliverer = {
  id: string
  name: string
  active: boolean
}

export type Route = {
  id: string
  name: string
  valueCents: number
  priorityOrder: number | null
}

export type RegisteredTrip = {
  id: string
  delivererId: string
  registeredAt: string
  routes: { id: string; name: string; valueCents: number }[]
  valueCents: number
  allowanceApplied: boolean
}

export type ReportPeriod = 'day' | 'week' | 'month'

export type ReportTotals = {
  orders: number
  trips: number
  variableValueCents: number
  allowanceCents: number
  totalValueCents: number
}

export type DelivererReport = ReportTotals & {
  delivererId: string
  name: string
}

export type Report = {
  period: { type: ReportPeriod; startDate: string; endDate: string }
  totals: ReportTotals
  deliverers: DelivererReport[]
}
