export type Admin = {
  id: string
  login: string
}

export type Session = {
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
  shift: WorkShift
  earlyEntry: boolean
  routes: { id: string; name: string; valueCents: number }[]
  valueCents: number
  allowanceApplied: boolean
  earlyEntryBonusApplied: boolean
}

export type ReportPeriod = 'day' | 'week' | 'month'
export type WorkShift = 'afternoon' | 'night'
export type ReportShift = WorkShift | 'unassigned'

export type ReportTotals = {
  orders: number
  trips: number
  variableValueCents: number
  allowanceCents: number
  earlyEntryBonusCents: number
  totalValueCents: number
}

export type ShiftBreakdown = Record<ReportShift, ReportTotals>

export type DelivererReport = ReportTotals & {
  delivererId: string
  name: string
  shifts: ShiftBreakdown
}

export type DailyReport = {
  date: string
  totals: ReportTotals
  shifts: ShiftBreakdown
}

export type DelivererDetail = {
  period: { type: ReportPeriod; startDate: string; endDate: string }
  deliverer: { id: string; name: string }
  allowances: {
    date: string
    shift: WorkShift | 'unassigned' | 'legacy'
    valueCents: number
    earlyEntry: boolean
  }[]
  trips: {
    id: string
    registeredAt: string
    shift: ReportShift
    routes: { name: string; valueCents: number }[]
    valueCents: number
  }[]
  totals: ReportTotals
}

export type DailyAllowance = { date: string; shift: WorkShift; valueCents: number }
export type DailyAllowanceRecord = {
  id: string
  delivererId: string
  delivererName: string
  date: string
  shift: ReportShift
  valueCents: number
  earlyEntry: boolean
}

export type ReportTrip = {
  id: string
  delivererId: string
  delivererName: string
  date: string
  shift: ReportShift
  registeredAt: string
  routes: { id: string; routeId: string; name: string; valueCents: number }[]
  valueCents: number
}

export type Report = {
  period: { type: ReportPeriod; startDate: string; endDate: string }
  totals: ReportTotals
  deliverers: DelivererReport[]
  byDate: DailyReport[]
}
