import { describe, expect, it } from 'vitest'

import { buildReport } from './report.js'

describe('report aggregation', () => {
  it('sums route values, one allowance per shift, and a single early-entry bonus', () => {
    const report = buildReport(
      [
        {
          tripId: 'trip-a1',
          delivererId: 'driver-a',
          name: 'Mateus',
          businessDate: '2026-12-09',
          shift: 'afternoon',
          orders: 2,
          variableValueCents: 1700,
        },
        {
          tripId: 'trip-a2',
          delivererId: 'driver-a',
          name: 'Mateus',
          businessDate: '2026-12-09',
          shift: 'night',
          orders: 1,
          variableValueCents: 1000,
        },
        {
          tripId: 'trip-b1',
          delivererId: 'driver-b',
          name: 'Pedro',
          businessDate: '2026-12-10',
          shift: 'afternoon',
          orders: 1,
          variableValueCents: 800,
        },
      ],
      [
        { delivererId: 'driver-a', name: 'Mateus', businessDate: '2026-12-09', shift: 'afternoon', allowanceCents: 3500, earlyEntry: false },
        { delivererId: 'driver-a', name: 'Mateus', businessDate: '2026-12-09', shift: 'night', allowanceCents: 3500, earlyEntry: true },
        { delivererId: 'driver-b', name: 'Pedro', businessDate: '2026-12-10', shift: 'afternoon', allowanceCents: 3500, earlyEntry: false },
      ],
      '2026-12-09',
      '2026-12-10',
    )

    expect(report.totals).toEqual({
      orders: 4,
      trips: 3,
      variableValueCents: 3500,
      allowanceCents: 10500,
      earlyEntryBonusCents: 1000,
      totalValueCents: 15000,
    })
    expect(report.deliverers[0]).toMatchObject({
      delivererId: 'driver-a',
      totalValueCents: 10700,
      shifts: {
        afternoon: { totalValueCents: 5200 },
        night: { earlyEntryBonusCents: 1000, totalValueCents: 5500 },
      },
    })
    expect(report.byDate).toHaveLength(2)
    expect(report.byDate[1]?.totals.totalValueCents).toBe(4300)
    expect(report.byDate.reduce((sum, day) => sum + day.totals.totalValueCents, 0)).toBe(report.totals.totalValueCents)
  })

  it('returns zero totals and a zero-valued bar for empty dates', () => {
    const report = buildReport([], [], '2026-12-09', '2026-12-09')
    expect(report.totals).toEqual({
      orders: 0,
      trips: 0,
      variableValueCents: 0,
      allowanceCents: 0,
      earlyEntryBonusCents: 0,
      totalValueCents: 0,
    })
    expect(report.byDate).toHaveLength(1)
    expect(report.byDate[0]?.totals.totalValueCents).toBe(0)
  })
})
