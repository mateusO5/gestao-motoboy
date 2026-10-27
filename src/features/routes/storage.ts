import { ROUTES } from '../../data/routes'
import type { DayRecord } from '../../types/history'

const STORAGE_KEY = 'app-entregador-selected-routes'
const COMPLETED_TRIPS_STORAGE_KEY = 'app-entregador-completed-trips'
const DAY_HISTORY_STORAGE_KEY = 'app-entregador-day-history'

export function saveSelectedRoutes(routeNames: string[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(routeNames))
}

export function saveCompletedTrips(trips: string[][]) {
  localStorage.setItem(COMPLETED_TRIPS_STORAGE_KEY, JSON.stringify(trips))
}

export function saveDayHistory(history: DayRecord[]) {
  localStorage.setItem(DAY_HISTORY_STORAGE_KEY, JSON.stringify(history))
}

export function loadSelectedRoutes(): string[] {
  try {
    const savedRoutes = localStorage.getItem(STORAGE_KEY)
    const parsedRoutes: unknown = savedRoutes ? JSON.parse(savedRoutes) : []

    if (!Array.isArray(parsedRoutes)) {
      return []
    }

    return parsedRoutes.filter(
      (routeName): routeName is string =>
        typeof routeName === 'string' && ROUTES.some((route) => route.name === routeName),
    )
  } catch (error) {
    console.error('Não foi possível carregar as rotas selecionadas do armazenamento local.', error)
    return []
  }
}

export function loadCompletedTrips(): string[][] {
  try {
    const savedTrips = localStorage.getItem(COMPLETED_TRIPS_STORAGE_KEY)
    const parsedTrips: unknown = savedTrips ? JSON.parse(savedTrips) : []

    if (!Array.isArray(parsedTrips)) {
      return []
    }

    return parsedTrips
      .filter((trip): trip is unknown[] => Array.isArray(trip))
      .map((trip) =>
        trip.filter(
          (routeName): routeName is string =>
            typeof routeName === 'string' && ROUTES.some((route) => route.name === routeName),
        ),
      )
      .filter((trip) => trip.length > 0)
  } catch (error) {
    console.error('Não foi possível carregar as saídas do armazenamento local.', error)
    return []
  }
}

export function loadDayHistory(): DayRecord[] {
  try {
    const savedHistory = localStorage.getItem(DAY_HISTORY_STORAGE_KEY)
    const parsedHistory: unknown = savedHistory ? JSON.parse(savedHistory) : []

    if (!Array.isArray(parsedHistory)) {
      return []
    }

    return parsedHistory
      .filter(
        (record): record is Omit<DayRecord, 'tripRoutes'> & { tripRoutes?: unknown } =>
          typeof record === 'object' &&
          record !== null &&
          typeof record.date === 'string' &&
          typeof record.orders === 'number' &&
          typeof record.trips === 'number' &&
          typeof record.value === 'number',
      )
      .map((record) => ({
        ...record,
        tripRoutes: Array.isArray(record.tripRoutes)
          ? record.tripRoutes.filter(
              (trip): trip is string[] =>
                Array.isArray(trip) &&
                trip.every(
                  (routeName) =>
                    typeof routeName === 'string' && ROUTES.some((route) => route.name === routeName),
                ),
            )
          : [],
      }))
  } catch (error) {
    console.error('Não foi possível carregar o histórico do armazenamento local.', error)
    return []
  }
}

export function getTodayKey() {
  return new Date().toISOString().slice(0, 10)
}
