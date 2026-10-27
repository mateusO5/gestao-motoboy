import { PRIMARY_ROUTE_NAMES, ROUTES } from '../data/routes'
import type { RouteValue } from '../types/routes'

export const PRIMARY_ROUTES = ROUTES.filter((route) => PRIMARY_ROUTE_NAMES.includes(route.name))

export const ALL_ROUTES = [...ROUTES].sort((firstRoute, secondRoute) =>
  firstRoute.name.localeCompare(secondRoute.name),
)

export function getSelectedRoutes(routeNames: string[]) {
  return ROUTES.filter((route) => routeNames.includes(route.name))
}

export function getCompletedRoutes(trips: string[][]) {
  return trips
    .flatMap((trip) => trip.map((routeName) => ROUTES.find((route) => route.name === routeName)))
    .filter((route): route is RouteValue => route !== undefined)
}

export function sumRouteValues(routes: RouteValue[]) {
  return routes.reduce((sum, route) => sum + route.value, 0)
}

export function toggleRouteSelection(routeNames: string[], routeName: string) {
  return routeNames.includes(routeName)
    ? routeNames.filter((name) => name !== routeName)
    : [...routeNames, routeName]
}
