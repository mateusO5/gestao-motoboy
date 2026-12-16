import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { LoginScreen } from '../features/auth/LoginScreen'
import type { Report, ReportTotals, ShiftBreakdown } from '../types/api'
import { ReportView } from './ReportView'

const zeroTotals: ReportTotals = {
  orders: 0,
  trips: 0,
  variableValueCents: 0,
  allowanceCents: 0,
  earlyEntryBonusCents: 0,
  totalValueCents: 0,
}

const emptyShifts: ShiftBreakdown = {
  afternoon: { ...zeroTotals },
  night: { ...zeroTotals },
  unassigned: { ...zeroTotals },
}

const emptyReport: Report = {
  period: { type: 'day', startDate: '2026-10-27', endDate: '2026-10-27' },
  totals: zeroTotals,
  deliverers: [],
  byDate: [{ date: '2026-10-27', totals: zeroTotals, shifts: emptyShifts }],
}

describe('screens', () => {
  it('shows an explicit empty state for periods without records', () => {
    const html = renderToStaticMarkup(<ReportView report={emptyReport} loading={false} error={null} onRetry={vi.fn()} />)

    expect(html).toContain('Nenhum registro neste período')
    expect(html).toContain('27/10/2026')
  })

  it('separates variable value, allowance and total per deliverer', () => {
    const report: Report = {
      period: { type: 'week', startDate: '2026-10-26', endDate: '2026-11-01' },
      totals: { orders: 2, trips: 1, variableValueCents: 1700, allowanceCents: 3500, earlyEntryBonusCents: 0, totalValueCents: 5200 },
      deliverers: [
        {
          delivererId: 'd1',
          name: 'Mateus',
          orders: 2,
          trips: 1,
          variableValueCents: 1700,
          allowanceCents: 3500,
          earlyEntryBonusCents: 0,
          totalValueCents: 5200,
          shifts: {
            ...emptyShifts,
            afternoon: {
              orders: 2,
              trips: 1,
              variableValueCents: 1700,
              allowanceCents: 3500,
              earlyEntryBonusCents: 0,
              totalValueCents: 5200,
            },
          },
        },
      ],
      byDate: [{ date: '2026-10-27', totals: zeroTotals, shifts: emptyShifts }],
    }

    const html = renderToStaticMarkup(<ReportView report={report} loading={false} error={null} onRetry={vi.fn()} />)

    expect(html).toContain('Mateus')
    expect(html).toContain('Valor das rotas')
    expect(html).toContain('Diárias')
    expect(html).toContain('52,00')
  })

  it('hides unassigned shifts while preserving them in overall totals', () => {
    const report: Report = {
      period: { type: 'day', startDate: '2026-10-27', endDate: '2026-10-27' },
      totals: {
        orders: 1,
        trips: 1,
        variableValueCents: 1000,
        allowanceCents: 3500,
        earlyEntryBonusCents: 0,
        totalValueCents: 4500,
      },
      deliverers: [
        {
          delivererId: 'd1',
          name: 'Mateus',
          orders: 1,
          trips: 1,
          variableValueCents: 1000,
          allowanceCents: 3500,
          earlyEntryBonusCents: 0,
          totalValueCents: 4500,
          shifts: {
            ...emptyShifts,
            unassigned: {
              orders: 1,
              trips: 1,
              variableValueCents: 1000,
              allowanceCents: 3500,
              earlyEntryBonusCents: 0,
              totalValueCents: 4500,
            },
          },
        },
      ],
      byDate: [{ date: '2026-10-27', totals: zeroTotals, shifts: emptyShifts }],
    }

    const html = renderToStaticMarkup(<ReportView report={report} loading={false} error={null} onRetry={vi.fn()} />)

    expect(html).not.toContain('Turno não informado')
    expect(html).not.toContain('Não informado')
    expect(html.match(/<article/g)).toHaveLength(2)
    expect(html).toContain('45,00')
  })

  it('shows API errors with a retry action', () => {
    const html = renderToStaticMarkup(<ReportView report={null} loading={false} error="Falha na API." onRetry={vi.fn()} />)

    expect(html).toContain('Falha na API.')
    expect(html).toContain('Tentar novamente')
  })

  it('renders the login form with the session-expired notice', () => {
    const html = renderToStaticMarkup(<LoginScreen notice="Sua sessão expirou. Entre novamente." onLogin={vi.fn()} />)

    expect(html).toContain('Sua sessão expirou')
    expect(html).toContain('type="password"')
  })
})
