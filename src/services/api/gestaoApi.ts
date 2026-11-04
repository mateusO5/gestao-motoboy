import type {
  Admin,
  DailyAllowance,
  Deliverer,
  DelivererDetail,
  RegisteredTrip,
  Report,
  ReportPeriod,
  Route,
  Session,
} from '../../types/api'
import { ApiError, apiRequest, type ApiRequestOptions } from './client'

export type GestaoApi = ReturnType<typeof createGestaoApi>

export async function login(loginName: string, password: string): Promise<Session> {
  const response = (await apiRequest('/auth/login', {
    method: 'POST',
    body: { login: loginName, password },
  })) as { admin: Admin; token: string }

  return { admin: response.admin, token: response.token }
}

// onUnauthorized é chamado quando o servidor recusa o token (sessão expirada ou revogada).
export function createGestaoApi(token: string, onUnauthorized: () => void) {
  async function call<T>(path: string, options: ApiRequestOptions = {}) {
    try {
      return (await apiRequest(path, { ...options, sessionToken: token })) as T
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

    getAllowance: (delivererId: string) => call<DailyAllowance>(`/deliverers/${delivererId}/allowance`),

    setAllowance: (delivererId: string, valueCents: number) =>
      call<DailyAllowance>(`/deliverers/${delivererId}/allowance`, { method: 'PUT', body: { valueCents } }),

    getDraft: async (delivererId: string) =>
      (await call<{ routeIds: string[] }>(`/deliverers/${delivererId}/draft`)).routeIds,

    saveDraft: async (delivererId: string, routeIds: string[]) => {
      await call<{ routeIds: string[] }>(`/deliverers/${delivererId}/draft`, {
        method: 'PUT',
        body: { routeIds },
      })
    },

    registerTrip: async (delivererId: string, routeIds: string[]) =>
      (
        await call<{ trip: RegisteredTrip }>(`/deliverers/${delivererId}/trips`, {
          method: 'POST',
          body: { routeIds },
        })
      ).trip,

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
