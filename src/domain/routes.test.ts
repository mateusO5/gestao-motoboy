import { describe, expect, it } from 'vitest'

import { ALL_ROUTES, getCompletedRoutes, getSelectedRoutes, PRIMARY_ROUTES, sumRouteValues, toggleRouteSelection } from './routes'

describe('route domain helpers', () => {
  it('exposes the seven prioritized routes and alphabetical complete list', () => {
    expect(PRIMARY_ROUTES).toHaveLength(7)
    expect(ALL_ROUTES.map((route) => route.name)).toEqual(
      [...ALL_ROUTES.map((route) => route.name)].sort((first, second) => first.localeCompare(second)),
    )
  })

  it('calculates the selected and completed route totals', () => {
    const selectedRoutes = getSelectedRoutes(['Pituba', 'Costa Azul'])
    const completedRoutes = getCompletedRoutes([['Pituba'], ['Itaigara', 'rota inválida']])

    expect(sumRouteValues(selectedRoutes)).toBe(17)
    expect(completedRoutes.map((route) => route.name)).toEqual(['Pituba', 'Itaigara'])
    expect(sumRouteValues(completedRoutes)).toBe(16)
  })

  it('toggles a route without mutating the current selection', () => {
    const current = ['Pituba']

    expect(toggleRouteSelection(current, 'Itaigara')).toEqual(['Pituba', 'Itaigara'])
    expect(toggleRouteSelection(current, 'Pituba')).toEqual([])
    expect(current).toEqual(['Pituba'])
  })
})
