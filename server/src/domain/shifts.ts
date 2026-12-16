import { localDateTimeToUtc } from './periods.js'

export type WorkShift = 'afternoon' | 'night'
export type ReportShift = WorkShift | 'unassigned'

function getLocalClock(instant: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant)
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  const minutes = Number(values.hour) * 60 + Number(values.minute)
  return { weekday: values.weekday, minutes }
}

export function inferShiftFromInstant(instant: Date, timeZone: string): WorkShift | null {
  const { weekday, minutes } = getLocalClock(instant, timeZone)
  if (minutes >= 11 * 60 && minutes < 16 * 60) {
    return 'afternoon'
  }

  const closesAt = ['Fri', 'Sat', 'Sun'].includes(weekday) ? 22 * 60 + 30 : 22 * 60 + 15
  return minutes >= 16 * 60 && minutes <= closesAt ? 'night' : null
}

export function resolveReportShift(
  shift: WorkShift | 'legacy' | 'unassigned' | null,
  instant: Date,
  timeZone: string,
): ReportShift {
  if (shift === 'unassigned') return 'unassigned'
  if (shift === 'afternoon' || shift === 'night') return shift
  return inferShiftFromInstant(instant, timeZone) ?? 'unassigned'
}

export function getShiftTimestamp(
  date: string,
  shift: WorkShift,
  earlyEntry: boolean,
  timeZone: string,
) {
  const hour = shift === 'afternoon' ? 11 : earlyEntry ? 16 : 17
  const utcDateTime = localDateTimeToUtc(date, hour, 0, timeZone)
  return new Date(`${utcDateTime.replace(' ', 'T')}Z`).toISOString()
}
