import { describe, expect, it } from 'vitest'

import { getBusinessDate, getDateRange } from './periods.js'

describe('report date ranges', () => {
  it('uses the business timezone for a daily report', () => {
    expect(getDateRange('day', '2026-10-26', 'America/Bahia')).toEqual({
      startDate: '2026-10-26',
      endDate: '2026-10-26',
      startAt: '2026-10-26 03:00:00.000',
      endAt: '2026-10-27 03:00:00.000',
    })
  })

  it('uses Monday through Sunday for weekly reports', () => {
    expect(getDateRange('week', '2026-10-28', 'America/Bahia')).toMatchObject({
      startDate: '2026-10-26',
      endDate: '2026-11-01',
      startAt: '2026-10-26 03:00:00.000',
      endAt: '2026-11-02 03:00:00.000',
    })
  })

  it('uses the calendar month and rejects invalid dates', () => {
    expect(getDateRange('month', '2026-02-14', 'America/Bahia')).toMatchObject({
      startDate: '2026-02-01',
      endDate: '2026-02-28',
      startAt: '2026-02-01 03:00:00.000',
      endAt: '2026-03-01 03:00:00.000',
    })
    expect(() => getDateRange('day', '2026-02-30', 'America/Bahia')).toThrow()
  })

  it('converts an instant to its business calendar date', () => {
    expect(getBusinessDate(new Date('2026-10-26T02:59:59.000Z'), 'America/Bahia')).toBe('2026-10-25')
    expect(getBusinessDate(new Date('2026-10-26T03:00:00.000Z'), 'America/Bahia')).toBe('2026-10-26')
  })
})
