import { describe, expect, it } from 'vitest'

import type { DelivererDetail } from '../../types/api'
import { buildPdfDailySummaries, buildPdfMonthSummaries, buildShiftSummaries, periodLabel } from './delivererPdf'

function detail(overrides: Partial<DelivererDetail> = {}): DelivererDetail {
  return {
    period: { type: 'day', startDate: '2026-12-15', endDate: '2026-12-15' },
    deliverer: { id: 'd1', name: 'Diego' },
    allowances: [
      { date: '2026-12-15', shift: 'afternoon', valueCents: 5500, earlyEntry: false },
      { date: '2026-12-15', shift: 'night', valueCents: 5500, earlyEntry: true },
    ],
    trips: [
      {
        id: 't1',
        registeredAt: '2026-12-15T19:00:00.000Z',
        shift: 'afternoon',
        routes: [{ name: 'Bairro interno', valueCents: 800 }],
        valueCents: 800,
      },
      {
        id: 't2',
        registeredAt: '2026-12-15T20:00:00.000Z',
        shift: 'night',
        routes: [
          { name: 'Outro bairro', valueCents: 900 },
          { name: 'Outro bairro', valueCents: 900 },
        ],
        valueCents: 1800,
      },
    ],
    totals: {
      orders: 3,
      trips: 2,
      variableValueCents: 2600,
      allowanceCents: 11000,
      earlyEntryBonusCents: 1000,
      totalValueCents: 14600,
    },
    ...overrides,
  }
}

describe('deliverer PDF financial summaries', () => {
  it('separates afternoon and night totals without route details', () => {
    const shifts = buildShiftSummaries(detail())

    expect(shifts.afternoon.trips).toBe(1)
    expect(shifts.afternoon.orders).toBe(1)
    expect(shifts.afternoon.variableValueCents).toBe(800)
    expect(shifts.afternoon.allowanceCents).toBe(5500)
    expect(shifts.afternoon.totalValueCents).toBe(6300)

    expect(shifts.night.trips).toBe(1)
    expect(shifts.night.orders).toBe(2)
    expect(shifts.night.variableValueCents).toBe(1800)
    expect(shifts.night.allowanceCents).toBe(5500)
    expect(shifts.night.earlyEntryBonusCents).toBe(1000)
    expect(shifts.night.totalValueCents).toBe(8300)
  })

  it('fills a daily-period result with the same route, allowance and bonus totals', () => {
    const rows = buildPdfDailySummaries(detail())

    expect(rows).toEqual([
      {
        label: '2026-12-15',
        trips: 2,
        orders: 3,
        routesCents: 2600,
        allowanceCents: 11000,
        bonusCents: 1000,
        totalCents: 14600,
      },
    ])
  })

  it('splits a month into calendar blocks including the final short block', () => {
    const monthly = detail({
      period: { type: 'month', startDate: '2026-12-01', endDate: '2026-12-31' },
    })
    const blocks = buildPdfMonthSummaries(monthly)

    expect(blocks.map((block) => block.label)).toEqual([
      '01 a 07',
      '08 a 14',
      '15 a 21',
      '22 a 28',
      '29 a 31',
    ])
  })

  it('returns a complete single-day period label', () => {
    expect(periodLabel({ type: 'day', startDate: '2026-12-15', endDate: '2026-12-15' })).toBe('15/12/2026')
  })

  it('keeps night-only and movement-free periods at zero or with the correct shift totals', () => {
    const nightOnly = detail({
      allowances: [{ date: '2026-12-15', shift: 'night', valueCents: 3500, earlyEntry: false }],
      trips: [],
      totals: {
        orders: 0,
        trips: 0,
        variableValueCents: 0,
        allowanceCents: 3500,
        earlyEntryBonusCents: 0,
        totalValueCents: 3500,
      },
    })
    const night = buildShiftSummaries(nightOnly)
    expect(night.afternoon.totalValueCents).toBe(0)
    expect(night.night.allowanceCents).toBe(3500)
    expect(night.night.totalValueCents).toBe(3500)

    const empty = detail({
      allowances: [],
      trips: [],
      totals: {
        orders: 0,
        trips: 0,
        variableValueCents: 0,
        allowanceCents: 0,
        earlyEntryBonusCents: 0,
        totalValueCents: 0,
      },
    })
    expect(buildPdfDailySummaries(empty)[0].totalCents).toBe(0)
  })

  it('preserves legacy unassigned records in daily PDF totals without exposing a shift category', () => {
    const legacy = detail({
      allowances: [{ date: '2026-12-15', shift: 'legacy', valueCents: 3500, earlyEntry: false }],
      trips: [
        {
          id: 'legacy-trip',
          registeredAt: '2026-12-15T20:00:00.000Z',
          shift: 'unassigned',
          routes: [{ name: 'Legacy route', valueCents: 800 }],
          valueCents: 800,
        },
      ],
      totals: {
        orders: 1,
        trips: 1,
        variableValueCents: 800,
        allowanceCents: 3500,
        earlyEntryBonusCents: 0,
        totalValueCents: 4300,
      },
    })

    expect(buildPdfDailySummaries(legacy)[0]).toMatchObject({
      trips: 1,
      orders: 1,
      routesCents: 800,
      allowanceCents: 3500,
      totalCents: 4300,
    })
  })
})
