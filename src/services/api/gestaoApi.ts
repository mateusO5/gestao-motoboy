import type {
  Admin,
  DailyAllowance,
  DailyAllowanceRecord,
  Deliverer,
  DelivererDetail,
  RegisteredTrip,
  Report,
  ReportPeriod,
  ReportShift,
  ReportTrip,
  Route,
  Session,
  WorkShift,
} from '../../types/api'
import { ApiError, apiRequest, type ApiRequestOptions } from './client'

export type GestaoApi = ReturnType<typeof createGestaoApi>

export async function login(loginName: string, password: string): Promise<Session> {
  const response = (await apiRequest('/auth/login', {
    method: 'POST',
    body: { login: loginName, password },
  })) as { admin: Admin }

  return { admin: response.admin }
}

export async function restoreSession(): Promise<Session | null> {
  try {
    const response = (await apiRequest('/auth/session')) as { admin: Admin }
    return { admin: response.admin }
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 401) {
      return null
    }
    throw error
  }
}

// onUnauthorized is called when the server rejects or expires the session cookie.
export function createGestaoApi(onUnauthorized: () => void) {
  async function call<T>(path: string, options: ApiRequestOptions = {}) {
    try {
      return (await apiRequest(path, options)) as T
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 401) {
        onUnauthorized()
      }
      throw error
    }
  }

  return {
    logout: () => call<void>('/auth/logout', { method: 'POST' }),

    getRoutes: async () => (await call<{ routes: Route[] }>('/routes')).routes,

    getDeliverers: async () =>
      (await call<{ deliverers: Deliverer[] }>('/deliverers?includeInactive=true')).deliverers,

    createDeliverer: async (name: string) =>
      (await call<{ deliverer: Deliverer }>('/deliverers', { method: 'POST', body: { name } })).deliverer,

    updateDeliverer: async (id: string, changes: { name?: string; active?: boolean; dailyAllowanceCents?: number }) =>
      (await call<{ deliverer: Deliverer }>(`/deliverers/${id}`, { method: 'PATCH', body: changes }))
        .deliverer,

    getAllowance: (delivererId: string, shift: WorkShift) =>
      call<DailyAllowance>(`/deliverers/${delivererId}/allowance?shift=${shift}`),

    setAllowance: (delivererId: string, valueCents: number, shift: WorkShift) =>
      call<DailyAllowance>(`/deliverers/${delivererId}/allowance`, { method: 'PUT', body: { valueCents, shift } }),

    getDraft: async (delivererId: string) =>
      (await call<{ routeIds: string[] }>(`/deliverers/${delivererId}/draft`)).routeIds,

    saveDraft: async (delivererId: string, routeIds: string[]) => {
      await call<{ routeIds: string[] }>(`/deliverers/${delivererId}/draft`, {
        method: 'PUT',
        body: { routeIds },
      })
    },

    registerTrip: async (
      delivererId: string,
      routeIds: string[],
      shift: WorkShift,
      earlyEntry = false,
      date?: string,
    ) =>
      (
        await call<{ trip: RegisteredTrip }>(`/deliverers/${delivererId}/trips`, {
          method: 'POST',
          body: { routeIds, shift, earlyEntry, ...(date ? { date } : {}) },
        })
      ).trip,

    getDayDetails: async (date: string, delivererId?: string) => {
      const query = new URLSearchParams({ date })
      if (delivererId) query.set('delivererId', delivererId)
      return call<{ trips: ReportTrip[]; allowances: DailyAllowanceRecord[] }>(`/reports/day-details?${query}`)
    },

    updateTrip: async (
      tripId: string,
      changes: {
        delivererId: string
        date: string
        shift: WorkShift
        routes: { id: string; valueCents: number }[]
      },
    ) =>
      call<{ trip: ReportTrip }>(`/reports/trips/${tripId}`, { method: 'PATCH', body: changes }),

    deleteTrip: (tripId: string) =>
      call<void>(`/reports/trips/${tripId}`, { method: 'DELETE' }),

    updateAllowance: async (
      allowanceId: string,
      changes: {
        delivererId: string
        date: string
        shift: ReportShift
        valueCents: number
        earlyEntry: boolean
      },
    ) => call<{ allowance: DailyAllowanceRecord }>(`/reports/allowances/${allowanceId}`, { method: 'PATCH', body: changes }),

    deleteAllowance: (allowanceId: string) =>
      call<void>(`/reports/allowances/${allowanceId}`, { method: 'DELETE' }),

    getDelivererDetail: (period: ReportPeriod, date: string, delivererId: string) => {
      const query = new URLSearchParams({ period, date, delivererId })
      return call<DelivererDetail>(`/reports/deliverer-detail?${query.toString()}`)
    },

    resetDay: (date: string) =>
      call<{ date: string; deletedTrips: number }>('/reports/reset', { method: 'POST', body: { date } }),

    getReport: (period: ReportPeriod, date: string, delivererId?: string) => {
      const query = new URLSearchParams({ period, date })
      if (delivererId) {
        query.set('delivererId', delivererId)
      }
      return call<Report>(`/reports?${query.toString()}`)
    },
  }
}
