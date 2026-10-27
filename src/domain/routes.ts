import type { Route } from '../types/api'

export function getPrimaryRoutes(routes: Route[]) {
  return routes
    .filter((route) => route.priorityOrder !== null)
    .sort((first, second) => (first.priorityOrder ?? 0) - (second.priorityOrder ?? 0))
}

export function getAllRoutes(routes: Route[]) {
  return [...routes].sort((first, second) => first.name.localeCompare(second.name))
}

export function getSelectedRoutes(routes: Route[], routeIds: string[]) {
  return routeIds
    .map((routeId) => routes.find((route) => route.id === routeId))
    .filter((route): route is Route => route !== undefined)
}

export function sumRouteValueCents(routes: Route[]) {
  return routes.reduce((sum, route) => sum + route.valueCents, 0)
}

export function toggleRouteSelection(routeIds: string[], routeId: string) {
  return routeIds.includes(routeId)
    ? routeIds.filter((id) => id !== routeId)
    : [...routeIds, routeId]
}
