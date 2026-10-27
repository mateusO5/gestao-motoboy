export type TripReportRow = {
  deliverer_id: string
  name: string
  orders: number | string
  trips: number | string
  variableValueCents: number | string
}

export type AllowanceReportRow = {
  deliverer_id: string
  allowanceCents: number | string
}

export type DelivererReport = {
  delivererId: string
  name: string
  orders: number
  trips: number
  variableValueCents: number
  allowanceCents: number
  totalValueCents: number
}

export function buildReport(tripRows: TripReportRow[], allowanceRows: AllowanceReportRow[]) {
  const rowsByDeliverer = new Map<string, DelivererReport>()

  for (const row of tripRows) {
    rowsByDeliverer.set(row.deliverer_id, {
      delivererId: row.deliverer_id,
      name: row.name,
      orders: Number(row.orders),
      trips: Number(row.trips),
      variableValueCents: Number(row.variableValueCents),
      allowanceCents: 0,
      totalValueCents: Number(row.variableValueCents),
    })
  }

  for (const allowance of allowanceRows) {
    const report = rowsByDeliverer.get(allowance.deliverer_id)
    if (report) {
      report.allowanceCents = Number(allowance.allowanceCents)
      report.totalValueCents = report.variableValueCents + report.allowanceCents
    }
  }

  const deliverers = [...rowsByDeliverer.values()].sort((first, second) =>
    first.name.localeCompare(second.name),
  )

  return {
    totals: deliverers.reduce(
      (totals, report) => ({
        orders: totals.orders + report.orders,
        trips: totals.trips + report.trips,
        variableValueCents: totals.variableValueCents + report.variableValueCents,
        allowanceCents: totals.allowanceCents + report.allowanceCents,
        totalValueCents: totals.totalValueCents + report.totalValueCents,
      }),
      { orders: 0, trips: 0, variableValueCents: 0, allowanceCents: 0, totalValueCents: 0 },
    ),
    deliverers,
  }
}
