import { describe, expect, it } from 'vitest'

import { addDays, addMonths, dateToWeekInput, formatDate, getTodayKey, monthInputToDate, startOfWeek, weekInputToDate } from './dates'
import { formatCents } from './money'

describe('date helpers', () => {
  it('uses the business time zone to find today', () => {
    // 02:00 UTC ainda é o dia anterior em America/Bahia (UTC-3).
    expect(getTodayKey(new Date('2026-10-28T02:00:00Z'))).toBe('2026-10-27')
  })

  it('adds days across month boundaries and formats dates', () => {
    expect(addDays('2026-10-31', 1)).toBe('2026-11-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(formatDate('2026-10-27')).toBe('27/10/2026')
  })

  it('converts week and month inputs to reference dates', () => {
    expect(weekInputToDate('2026-W44')).toBe('2026-10-26')
    expect(weekInputToDate('2026-W01')).toBe('2025-12-29')
    expect(weekInputToDate('invalido')).toBeNull()
    expect(monthInputToDate('2026-10')).toBe('2026-10-01')
    expect(monthInputToDate('')).toBeNull()
  })

  it('converts a date back to its ISO week input', () => {
    expect(dateToWeekInput('2026-10-27')).toBe('2026-W44')
    expect(dateToWeekInput('2025-12-29')).toBe('2026-W01')
    expect(dateToWeekInput('2027-01-01')).toBe('2026-W53')
  })

  it('moves report periods across month and year boundaries', () => {
    expect(startOfWeek('2027-01-01')).toBe('2026-12-28')
    expect(addMonths('2026-12-01', 1)).toBe('2027-01-01')
    expect(addMonths('2027-01-01', -1)).toBe('2026-12-01')
  })
})

describe('money helper', () => {
  it('formats cents as Brazilian reais', () => {
    expect(formatCents(3500).replace(/\s/g, ' ')).toBe('R$ 35,00')
    expect(formatCents(1790).replace(/\s/g, ' ')).toBe('R$ 17,90')
  })
})
