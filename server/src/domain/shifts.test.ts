import { describe, expect, it } from 'vitest'

import { inferShiftFromInstant, resolveReportShift } from './shifts.js'

const timeZone = 'America/Bahia'

function instant(localDateTime: string) {
  return new Date(`${localDateTime}-03:00`)
}

describe('shift classification', () => {
  it('classifies afternoon and early/regular night hours', () => {
    expect(inferShiftFromInstant(instant('2026-12-09T11:00'), timeZone)).toBe('afternoon')
    expect(inferShiftFromInstant(instant('2026-12-09T15:59'), timeZone)).toBe('afternoon')
    expect(inferShiftFromInstant(instant('2026-12-09T16:00'), timeZone)).toBe('night')
    expect(inferShiftFromInstant(instant('2026-12-09T17:00'), timeZone)).toBe('night')
  })

  it('uses the weekday-specific closing time and leaves out-of-window entries unassigned', () => {
    expect(inferShiftFromInstant(instant('2026-12-10T22:15'), timeZone)).toBe('night')
    expect(inferShiftFromInstant(instant('2026-12-10T22:16'), timeZone)).toBeNull()
    expect(inferShiftFromInstant(instant('2026-12-11T22:30'), timeZone)).toBe('night')
    expect(inferShiftFromInstant(instant('2026-12-11T22:31'), timeZone)).toBeNull()
    expect(inferShiftFromInstant(instant('2026-12-09T10:59'), timeZone)).toBeNull()
  })

  it('infers legacy rows from their local timestamps but respects explicit unassigned records', () => {
    expect(resolveReportShift('legacy', instant('2026-12-09T12:00'), timeZone)).toBe('afternoon')
    expect(resolveReportShift('legacy', instant('2026-12-09T09:00'), timeZone)).toBe('unassigned')
    expect(resolveReportShift('unassigned', instant('2026-12-09T12:00'), timeZone)).toBe('unassigned')
  })
})
