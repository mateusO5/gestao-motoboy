import { describe, expect, it } from 'vitest'

import { buildReport } from './report.js'

describe('report aggregation', () => {
  it('combines route earnings and one daily allowance per deliverer', () => {
    const report = buildReport(
      [
        {
          deliverer_id: 'driver-a',
          name: 'Mateus',
          orders: '3',
          trips: '2',
          variableValueCents: '2700',
        },
        {
          deliverer_id: 'driver-b',
          name: 'Pedro',
          orders: 1,
          trips: 1,
          variableValueCents: 800,
        },
      ],
      [
        { deliverer_id: 'driver-a', allowanceCents: 3500 },
        { deliverer_id: 'driver-b', allowanceCents: '3500' },
      ],
    )

    expect(report.totals).toEqual({
      orders: 4,
      trips: 3,
      variableValueCents: 3500,
      allowanceCents: 7000,
      totalValueCents: 10500,
    })
    expect(report.deliverers[0]).toMatchObject({
      delivererId: 'driver-a',
      totalValueCents: 6200,
    })
  })

  it('returns zero totals for empty periods', () => {
    expect(buildReport([], [])).toEqual({
      totals: {
        orders: 0,
        trips: 0,
        variableValueCents: 0,
        allowanceCents: 0,
        totalValueCents: 0,
      },
      deliverers: [],
    })
  })
})
