// Mesmo fuso de negócio usado pela API para fechar dias, semanas e meses.
export const BUSINESS_TIME_ZONE = 'America/Bahia'

export function getTodayKey(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

export function addDays(dateKey: string, days: number) {
  const date = new Date(`${dateKey}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export function startOfWeek(dateKey: string) {
  const date = new Date(`${dateKey}T00:00:00Z`)
  return addDays(dateKey, -((date.getUTCDay() + 6) % 7))
}

export function addMonths(dateKey: string, months: number) {
  const [year, month] = dateKey.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1 + months, 1)).toISOString().slice(0, 10)
}

export function formatDate(dateKey: string) {
  const [year, month, day] = dateKey.split('-')
  return `${day}/${month}/${year}`
}

// Converte o valor de <input type="week"> ("2026-W44") na segunda-feira da semana ISO.
export function weekInputToDate(value: string) {
  const match = /^(\d{4})-W(\d{2})$/.exec(value)
  if (!match) {
    return null
  }

  const year = Number(match[1])
  const week = Number(match[2])
  // 4 de janeiro sempre pertence à semana ISO 1.
  const januaryFourth = new Date(Date.UTC(year, 0, 4))
  const daysFromMonday = (januaryFourth.getUTCDay() + 6) % 7
  return addDays(januaryFourth.toISOString().slice(0, 10), -daysFromMonday + (week - 1) * 7)
}

// Converte o valor de <input type="month"> ("2026-10") no primeiro dia do mês.
export function monthInputToDate(value: string) {
  return /^\d{4}-\d{2}$/.test(value) ? `${value}-01` : null
}

export function dateToWeekInput(dateKey: string) {
  const date = new Date(`${dateKey}T00:00:00Z`)
  // A semana ISO pertence ao ano da sua quinta-feira.
  const thursday = new Date(date)
  thursday.setUTCDate(date.getUTCDate() + 3 - ((date.getUTCDay() + 6) % 7))
  const year = thursday.getUTCFullYear()
  const dayOfYear = (thursday.getTime() - Date.UTC(year, 0, 1)) / 86400000 + 1
  return `${year}-W${String(Math.ceil(dayOfYear / 7)).padStart(2, '0')}`
}
