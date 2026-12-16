export type ReportPeriod = 'day' | 'week' | 'month'

export type DateRange = {
  startDate: string
  endDate: string
  startAt: string
  endAt: string
}

export class InvalidDateRangeError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InvalidDateRangeError'
  }
}

function parseDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new InvalidDateRangeError('date must use YYYY-MM-DD format.')
  }

  const [year, month, day] = date.split('-').map(Number)
  const parsed = new Date(Date.UTC(year, month - 1, day))
  if (parsed.toISOString().slice(0, 10) !== date) {
    throw new InvalidDateRangeError('date must be a valid calendar date.')
  }
  return parsed
}

function addDays(date: Date, count: number) {
  const result = new Date(date)
  result.setUTCDate(result.getUTCDate() + count)
  return result
}

function formatDate(date: Date) {
  return date.toISOString().slice(0, 10)
}

export function getBusinessDate(instant: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant)
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}`
}

export function localDateTimeToUtc(date: string, hour: number, minute: number, timeZone: string) {
  const localDate = parseDate(date)
  const targetUtc = localDate.getTime() + (hour * 60 + minute) * 60_000
  let guess = targetUtc
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  })

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = formatter.formatToParts(new Date(guess))
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
    const representedAsUtc = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour),
      Number(values.minute),
      Number(values.second),
    )
    const difference = targetUtc - representedAsUtc
    guess += difference
    if (difference === 0) {
      break
    }
  }

  return new Date(guess).toISOString().slice(0, 23).replace('T', ' ')
}

export function getDateRange(period: ReportPeriod, referenceDate: string, timeZone: string): DateRange {
  const parsedReference = parseDate(referenceDate)

  let start = parsedReference
  let end: Date

  if (period === 'week') {
    const daysFromMonday = (parsedReference.getUTCDay() + 6) % 7
    start = addDays(parsedReference, -daysFromMonday)
    end = addDays(start, 6)
  } else if (period === 'month') {
    start = new Date(Date.UTC(parsedReference.getUTCFullYear(), parsedReference.getUTCMonth(), 1))
    end = new Date(Date.UTC(parsedReference.getUTCFullYear(), parsedReference.getUTCMonth() + 1, 0))
  } else {
    end = parsedReference
  }

  const startDate = formatDate(start)
  const endDate = formatDate(end)
  const exclusiveEndDate = formatDate(addDays(end, 1))

  return {
    startDate,
    endDate,
    startAt: localDateTimeToUtc(startDate, 0, 0, timeZone),
    endAt: localDateTimeToUtc(exclusiveEndDate, 0, 0, timeZone),
  }
}
