// @vitest-environment jsdom

import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from '../../services/api/client'
import type { GestaoApi } from '../../services/api/gestaoApi'
import type { Deliverer, Route } from '../../types/api'
import { RoutesSection } from './RoutesSection'

vi.mock('./AllowanceCard', () => ({ AllowanceCard: () => null }))

const deliverers: Deliverer[] = [
  { id: 'deliverer-a', name: 'Entregador A', active: true, dailyAllowanceCents: 5000 },
  { id: 'deliverer-b', name: 'Entregador B', active: true, dailyAllowanceCents: 5000 },
]
const routes: Route[] = [
  { id: 'pituba', name: 'Pituba', valueCents: 800, priorityOrder: 1 },
  { id: 'candeal', name: 'Candeal', valueCents: 900, priorityOrder: 2 },
]

function Harness({ api }: { api: GestaoApi }) {
  const [selectedDelivererId, setSelectedDelivererId] = useState<string | null>(null)

  return (
    <RoutesSection
      key={selectedDelivererId}
      api={api}
      routes={routes}
      deliverers={deliverers}
      selectedDelivererId={selectedDelivererId}
      onSelectDeliverer={setSelectedDelivererId}
    />
  )
}

function findButton(container: HTMLElement, label: string) {
  const button = [...container.querySelectorAll('button')].find(
    (candidate) => candidate.getAttribute('aria-label') === label || candidate.textContent?.trim() === label,
  )
  if (!button) throw new Error(`Button not found: ${label}`)
  return button
}

async function settleEffects() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

describe('RoutesSection draft lifecycle', () => {
  const roots: Root[] = []
  let container: HTMLDivElement

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    container = document.createElement('div')
    document.body.append(container)
  })

  afterEach(async () => {
    await act(async () => {
      roots.splice(0).forEach((root) => root.unmount())
    })
    container.remove()
    vi.unstubAllGlobals()
  })

  function mount(api: GestaoApi) {
    const root = createRoot(container)
    roots.push(root)
    act(() => root.render(<Harness api={api} />))
  }

  it('saves quantities per deliverer and recovers the saved selection after remount', async () => {
    const savedDrafts = new Map<string, string[]>([['deliverer-b', ['candeal']]])
    const api = {
      getDraft: vi.fn(async (delivererId: string) => [...(savedDrafts.get(delivererId) ?? [])]),
      saveDraft: vi.fn(async (delivererId: string, routeIds: string[]) => {
        savedDrafts.set(delivererId, [...routeIds])
      }),
    } as unknown as GestaoApi
    mount(api)

    act(() => findButton(container, 'Entregador A').click())
    await settleEffects()
    expect(api.getDraft).toHaveBeenCalledWith('deliverer-a')

    act(() => findButton(container, 'Adicionar Pituba').click())
    await settleEffects()
    act(() => findButton(container, 'Aumentar Pituba').click())
    await settleEffects()
    expect(savedDrafts.get('deliverer-a')).toEqual(['pituba', 'pituba'])
    expect(container.textContent).toContain('2×')

    act(() => findButton(container, 'Entregador B').click())
    await settleEffects()
    expect(api.getDraft).toHaveBeenLastCalledWith('deliverer-b')
    expect(container.textContent).toContain('Candeal')
    expect(container.textContent).toContain('1×')

    act(() => findButton(container, 'Entregador A').click())
    await settleEffects()
    expect(container.textContent).toContain('2×')

    await act(async () => roots[0]?.unmount())
    roots.length = 0
    mount(api)
    act(() => findButton(container, 'Entregador A').click())
    await settleEffects()
    expect(container.textContent).toContain('2×')
    expect(api.getDraft).toHaveBeenLastCalledWith('deliverer-a')
  })

  it('prevents switching deliverers while a draft save is in flight', async () => {
    let completeSave: (() => void) | undefined
    const api = {
      getDraft: vi.fn(async () => []),
      saveDraft: vi.fn(
        () =>
          new Promise<void>((resolve) => {
            completeSave = resolve
          }),
      ),
    } as unknown as GestaoApi
    mount(api)

    act(() => findButton(container, 'Entregador A').click())
    await settleEffects()
    act(() => findButton(container, 'Adicionar Pituba').click())
    await settleEffects()

    expect(findButton(container, 'Entregador B').hasAttribute('disabled')).toBe(true)
    await act(async () => {
      completeSave?.()
    })
    await settleEffects()
    expect(findButton(container, 'Entregador B').hasAttribute('disabled')).toBe(false)
  })

  it('shows API save failures instead of silently treating the draft as saved', async () => {
    const api = {
      getDraft: vi.fn(async () => []),
      saveDraft: vi.fn(async () => {
        throw new ApiError('Os dados enviados são inválidos.', 400, 'VALIDATION_ERROR')
      }),
    } as unknown as GestaoApi
    mount(api)

    act(() => findButton(container, 'Entregador A').click())
    await settleEffects()
    act(() => findButton(container, 'Adicionar Pituba').click())
    await settleEffects()

    expect(container.textContent).toContain(
      'Não foi possível salvar o rascunho: Os dados enviados são inválidos.',
    )
  })
})
