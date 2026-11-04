import type { Route } from '../types/api'

export type SelectedRoute = {
  route: Route
  quantity: number
  valueCents: number
}

export function getPrimaryRoutes(routes: Route[]) {
  return routes
    .filter((route) => route.priorityOrder !== null)
    .sort((first, second) => (first.priorityOrder ?? 0) - (second.priorityOrder ?? 0))
}

export function getAllRoutes(routes: Route[]) {
  return [...routes].sort((first, second) => first.name.localeCompare(second.name))
}

// A seleção é uma lista de ids em que cada repetição é mais um pedido para o mesmo bairro.
export function addRoute(routeIds: string[], routeId: string) {
  return [...routeIds, routeId]
}

export function removeRoute(routeIds: string[], routeId: string) {
  const index = routeIds.lastIndexOf(routeId)
  return index === -1 ? routeIds : routeIds.filter((_, position) => position !== index)
}

export function countRoute(routeIds: string[], routeId: string) {
  return routeIds.filter((id) => id === routeId).length
}

// Agrupa a seleção por bairro, mantendo a ordem da primeira escolha.
export function getSelectedRoutes(routes: Route[], routeIds: string[]): SelectedRoute[] {
  return [...new Set(routeIds)]
    .map((routeId) => routes.find((route) => route.id === routeId))
    .filter((route): route is Route => route !== undefined)
    .map((route) => {
      const quantity = countRoute(routeIds, route.id)
      return { route, quantity, valueCents: route.valueCents * quantity }
    })
}

export function countOrders(selected: SelectedRoute[]) {
  return selected.reduce((sum, item) => sum + item.quantity, 0)
}

export function sumRouteValueCents(selected: SelectedRoute[]) {
  return selected.reduce((sum, item) => sum + item.valueCents, 0)
}
