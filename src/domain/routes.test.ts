import { describe, expect, it } from 'vitest'

import type { Route } from '../types/api'
import {
  getAllRoutes,
  getPrimaryRoutes,
  getSelectedRoutes,
  sumRouteValueCents,
  toggleRouteSelection,
} from './routes'

const routes: Route[] = [
  { id: 'b', name: 'Bairro B', valueCents: 900, priorityOrder: 2 },
  { id: 'c', name: 'Bairro C', valueCents: 800, priorityOrder: null },
  { id: 'a', name: 'Bairro A', valueCents: 800, priorityOrder: 1 },
]

describe('route domain helpers', () => {
  it('lists priority routes by priority and all routes alphabetically', () => {
    expect(getPrimaryRoutes(routes).map((route) => route.id)).toEqual(['a', 'b'])
    expect(getAllRoutes(routes).map((route) => route.id)).toEqual(['a', 'b', 'c'])
  })

  it('sums selected route values in cents', () => {
    const selected = getSelectedRoutes(routes, ['a', 'b', 'inexistente'])

    expect(selected.map((route) => route.id)).toEqual(['a', 'b'])
    expect(sumRouteValueCents(selected)).toBe(1700)
  })

  it('toggles a route without mutating the current selection', () => {
    const current = ['a']

    expect(toggleRouteSelection(current, 'b')).toEqual(['a', 'b'])
    expect(toggleRouteSelection(current, 'a')).toEqual([])
    expect(current).toEqual(['a'])
  })
})
