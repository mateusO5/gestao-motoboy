import { formatDate } from '../../domain/dates'
import { formatCents } from '../../domain/money'
import type { DelivererDetail } from '../../types/api'

type RouteLine = { name: string; quantity: number; valueCents: number }

// Agrupa pedidos repetidos do mesmo bairro, mantendo a ordem da primeira ocorrência.
export function groupRoutes(routes: { name: string; valueCents: number }[]): RouteLine[] {
  const lines = new Map<string, RouteLine>()
  for (const route of routes) {
    const line = lines.get(route.name) ?? { name: route.name, quantity: 0, valueCents: 0 }
    line.quantity += 1
    line.valueCents += route.valueCents
    lines.set(route.name, line)
  }
  return [...lines.values()]
}

export function describeRoutes(routes: { name: string; valueCents: number }[]) {
  return groupRoutes(routes)
    .map((line) => (line.quantity > 1 ? `${line.name} x${line.quantity}` : line.name))
    .join(', ')
}

type DocWithTable = { lastAutoTable: { finalY: number } }

function finalY(doc: unknown) {
  return (doc as DocWithTable).lastAutoTable.finalY
}

function money(valueCents: number) {
  return formatCents(valueCents).replace(/\s/g, ' ')
}

function formatDateTime(isoDate: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Bahia',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
    .format(new Date(isoDate))
    .replace(',', '')
}

function periodLabel({ startDate, endDate }: DelivererDetail['period']) {
  return startDate === endDate ? formatDate(startDate) : `${formatDate(startDate)} a ${formatDate(endDate)}`
}

export async function downloadDelivererPdf(detail: DelivererDetail) {
  // Carregado sob demanda para não pesar na abertura do sistema.
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])

  const doc = new jsPDF()
  const { deliverer, period, totals, trips } = detail

  doc.setFontSize(18)
  doc.text('Relatório do entregador', 14, 18)
  doc.setFontSize(11)
  doc.text(`Entregador: ${deliverer.name}`, 14, 27)
  doc.text(`Período: ${periodLabel(period)}`, 14, 33)
  doc.text(`Gerado em: ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Bahia' })}`, 14, 39)

  autoTable(doc, {
    startY: 45,
    head: [['Saídas', 'Pedidos', 'Ganho variável', 'Diária', 'Total']],
    body: [
      [
        String(totals.trips),
        String(totals.orders),
        money(totals.variableValueCents),
        money(totals.allowanceCents),
        money(totals.totalValueCents),
      ],
    ],
  })

  if (trips.length === 0) {
    doc.text('Nenhuma saída registrada no período.', 14, finalY(doc) + 10)
  } else {
    doc.setFontSize(13)
    doc.text('Saídas', 14, finalY(doc) + 10)
    autoTable(doc, {
      startY: finalY(doc) + 13,
      head: [['Data/hora', 'Rotas', 'Pedidos', 'Valor']],
      body: trips.map((trip) => [
        formatDateTime(trip.registeredAt),
        describeRoutes(trip.routes),
        String(trip.routes.length),
        money(trip.valueCents),
      ]),
      columnStyles: { 1: { cellWidth: 90 } },
    })

    doc.setFontSize(13)
    doc.text('Resumo por rota', 14, finalY(doc) + 10)
    autoTable(doc, {
      startY: finalY(doc) + 13,
      head: [['Rota', 'Pedidos', 'Valor']],
      body: groupRoutes(trips.flatMap((trip) => trip.routes)).map((line) => [
        line.name,
        String(line.quantity),
        money(line.valueCents),
      ]),
    })
  }

  const slug = deliverer.name.normalize('NFD').replace(/[^\w]+/g, '-').toLowerCase()
  const dates = period.startDate === period.endDate ? period.startDate : `${period.startDate}_a_${period.endDate}`
  doc.save(`relatorio-${slug}-${dates}.pdf`)
}
