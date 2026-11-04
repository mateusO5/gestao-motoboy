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
  dailyAllowanceCents: number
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

export type DelivererDetail = {
  period: { type: ReportPeriod; startDate: string; endDate: string }
  deliverer: { id: string; name: string }
  trips: { id: string; registeredAt: string; routes: { name: string; valueCents: number }[]; valueCents: number }[]
  totals: ReportTotals
}

export type DailyAllowance = { date: string; valueCents: number }

export type Report = {
  period: { type: ReportPeriod; startDate: string; endDate: string }
  totals: ReportTotals
  deliverers: DelivererReport[]
}
