import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { createGestaoApi } from '../../services/api/gestaoApi'
import { RoutesSection } from './RoutesSection'

describe('RoutesSection shift selection', () => {
  it('renders the two accessible shift cards and the night early-entry toggle', () => {
    const html = renderToStaticMarkup(
      <RoutesSection
        api={createGestaoApi(vi.fn())}
        routes={[]}
        deliverers={[{ id: 'deliverer-1', name: 'Entregador', active: true, dailyAllowanceCents: 3500 }]}
        selectedDelivererId="deliverer-1"
        onSelectDeliverer={vi.fn()}
      />,
    )
    const radios = [...html.matchAll(/<input type="radio"[^>]*>/g)].map(([input]) => input)

    expect(html).toContain('<fieldset')
    expect(html).toContain('Turno da tarde')
    expect(html).toContain('11h às 16h')
    expect(html).toContain('Turno da noite')
    expect(html).toContain('22h15 (seg. a qui.)')
    expect(html).toContain('22h30 (sex. a dom.)')
    expect(html).toContain('Entrada antecipada')
    expect(html).toContain('Chegada às 16h • Adicional de R$ 10,00 na diária')
    expect(radios).toHaveLength(2)
    expect(radios.filter((input) => input.includes('checked=""'))).toHaveLength(1)
    expect(radios.find((input) => input.includes('value="night"'))).toContain('checked=""')
  })
})
