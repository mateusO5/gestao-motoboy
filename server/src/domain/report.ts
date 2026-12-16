import type { ReportShift } from './shifts.js'

export type ReportTotals = {
  orders: number
  trips: number
  variableValueCents: number
  allowanceCents: number
  earlyEntryBonusCents: number
  totalValueCents: number
}

export type ShiftTotals = ReportTotals
export type ShiftBreakdown = Record<ReportShift, ShiftTotals>

export type TripReportRow = {
  tripId: string
  delivererId: string
  name: string
  businessDate: string
  shift: ReportShift
  orders: number | string
  variableValueCents: number | string
}

export type AllowanceReportRow = {
  delivererId: string
  name: string
  businessDate: string
  shift: ReportShift
  allowanceCents: number | string
  earlyEntry: boolean | number
}

type ReportBucket = {
  totals: ReportTotals
  shifts: ShiftBreakdown
}

type DelivererBucket = ReportBucket & {
  delivererId: string
  name: string
}

type DailyBucket = ReportBucket & {
  date: string
}

const reportShifts: ReportShift[] = ['afternoon', 'night', 'unassigned']

function emptyTotals(): ReportTotals {
  return {
    orders: 0,
    trips: 0,
    variableValueCents: 0,
    allowanceCents: 0,
    earlyEntryBonusCents: 0,
    totalValueCents: 0,
  }
}

function emptyBucket(): ReportBucket {
  return {
    totals: emptyTotals(),
    shifts: {
      afternoon: emptyTotals(),
      night: emptyTotals(),
      unassigned: emptyTotals(),
    },
  }
}

function addTotals(target: ReportTotals, source: ReportTotals) {
  target.orders += source.orders
  target.trips += source.trips
  target.variableValueCents += source.variableValueCents
  target.allowanceCents += source.allowanceCents
  target.earlyEntryBonusCents += source.earlyEntryBonusCents
  target.totalValueCents += source.totalValueCents
}

function finalize(bucket: ReportBucket) {
  for (const shift of reportShifts) {
    const values = bucket.shifts[shift]
    values.totalValueCents = values.variableValueCents + values.allowanceCents + values.earlyEntryBonusCents
  }

  bucket.totals.totalValueCents =
    bucket.totals.variableValueCents + bucket.totals.allowanceCents + bucket.totals.earlyEntryBonusCents
  return bucket
}

function ensureDailyBucket(daily: Map<string, DailyBucket>, date: string) {
  let bucket = daily.get(date)
  if (!bucket) {
    bucket = { date, ...emptyBucket() }
    daily.set(date, bucket)
  }
  return bucket
}

function ensureDelivererBucket(deliverers: Map<string, DelivererBucket>, id: string, name: string) {
  let bucket = deliverers.get(id)
  if (!bucket) {
    bucket = { delivererId: id, name, ...emptyBucket() }
    deliverers.set(id, bucket)
  }
  return bucket
}

export function buildReport(
  tripRows: TripReportRow[],
  allowanceRows: AllowanceReportRow[],
  startDate: string,
  endDate: string,
) {
  const deliverers = new Map<string, DelivererBucket>()
  const daily = new Map<string, DailyBucket>()

  for (const row of tripRows) {
    const deliverer = ensureDelivererBucket(deliverers, row.delivererId, row.name)
    const day = ensureDailyBucket(daily, row.businessDate)
    const orders = Number(row.orders)
    const valueCents = Number(row.variableValueCents)

    for (const bucket of [deliverer, day]) {
      const shiftTotals = bucket.shifts[row.shift]
      bucket.totals.orders += orders
      bucket.totals.trips += 1
      bucket.totals.variableValueCents += valueCents
      shiftTotals.orders += orders
      shiftTotals.trips += 1
      shiftTotals.variableValueCents += valueCents
    }
  }

  for (const row of allowanceRows) {
    const deliverer = ensureDelivererBucket(deliverers, row.delivererId, row.name)
    const day = ensureDailyBucket(daily, row.businessDate)
    const allowanceCents = Number(row.allowanceCents)
    const earlyEntryBonusCents = row.shift === 'night' && Boolean(row.earlyEntry) ? 1000 : 0

    for (const bucket of [deliverer, day]) {
      bucket.totals.allowanceCents += allowanceCents
      bucket.totals.earlyEntryBonusCents += earlyEntryBonusCents
      bucket.shifts[row.shift].allowanceCents += allowanceCents
      bucket.shifts[row.shift].earlyEntryBonusCents += earlyEntryBonusCents
    }
  }

  const start = new Date(`${startDate}T00:00:00Z`)
  const end = new Date(`${endDate}T00:00:00Z`)
  const dailyRows: DailyBucket[] = []
  for (const current = start; current <= end; current.setUTCDate(current.getUTCDate() + 1)) {
    const date = current.toISOString().slice(0, 10)
    dailyRows.push(ensureDailyBucket(daily, date))
  }

  for (const bucket of deliverers.values()) {
    finalize(bucket)
  }
  for (const bucket of daily.values()) {
    finalize(bucket)
  }

  const delivererReports = [...deliverers.values()].map(({ delivererId, name, totals, shifts }) => ({
    delivererId,
    name,
    ...totals,
    shifts,
  }))

  return {
    totals: delivererReports.reduce(
      (totals, report) => {
        addTotals(totals, report)
        return totals
      },
      emptyTotals(),
    ),
    deliverers: delivererReports.sort((first, second) => first.name.localeCompare(second.name)),
    byDate: dailyRows.sort((first, second) => first.date.localeCompare(second.date)),
  }
}
