import { describe, expect, it } from 'vitest'

import type { Route } from '../types/api'
import { parseMoneyToCents } from './money'
import {
  addRoute,
  countOrders,
  countRoute,
  getAllRoutes,
  getPrimaryRoutes,
  getSelectedRoutes,
  removeRoute,
  sumRouteValueCents,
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

  it('counts repeated routes as extra orders and multiplies their value', () => {
    const selected = getSelectedRoutes(routes, ['a', 'b', 'a', 'a', 'inexistente'])

    expect(selected.map((item) => [item.route.id, item.quantity, item.valueCents])).toEqual([
      ['a', 3, 2400],
      ['b', 1, 900],
    ])
    expect(countOrders(selected)).toBe(4)
    expect(sumRouteValueCents(selected)).toBe(3300)
  })

  it('adds and removes one order at a time without mutating the selection', () => {
    const current = ['a', 'b']
    const added = addRoute(current, 'a')

    expect(added).toEqual(['a', 'b', 'a'])
    expect(countRoute(added, 'a')).toBe(2)
    expect(removeRoute(added, 'a')).toEqual(['a', 'b'])
    expect(removeRoute(['a'], 'a')).toEqual([])
    expect(removeRoute(current, 'z')).toEqual(['a', 'b'])
    expect(current).toEqual(['a', 'b'])
  })
})

describe('parseMoneyToCents', () => {
  it('accepts Brazilian and plain decimal formats', () => {
    expect(parseMoneyToCents('35')).toBe(3500)
    expect(parseMoneyToCents('35,5')).toBe(3550)
    expect(parseMoneyToCents('R$ 55,00')).toBe(5500)
    expect(parseMoneyToCents('12.34')).toBe(1234)
  })

  it('rejects invalid values', () => {
    expect(parseMoneyToCents('')).toBeNull()
    expect(parseMoneyToCents('abc')).toBeNull()
    expect(parseMoneyToCents('-5')).toBeNull()
    expect(parseMoneyToCents('1,234')).toBeNull()
  })
})
