import { addDays, formatDate } from '../../domain/dates'
import { formatCents } from '../../domain/money'
import type { DelivererDetail, Report, ReportTotals } from '../../types/api'

type ShiftKey = 'afternoon' | 'night' | 'unassigned'

type ShiftSummary = ReportTotals

type PdfBlock = {
  label: string
  trips: number
  orders: number
  routesCents: number
  allowanceCents: number
  bonusCents: number
  totalCents: number
}

export function getBusinessDate(isoDate: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bahia',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(isoDate))
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}`
}

export function periodLabel({ startDate, endDate }: DelivererDetail['period']) {
  return startDate === endDate ? formatDate(startDate) : `${formatDate(startDate)} a ${formatDate(endDate)}`
}

export function buildShiftSummaries(detail: DelivererDetail) {
  const result: Record<ShiftKey, ShiftSummary> = {
    afternoon: emptyTotals(),
    night: emptyTotals(),
    unassigned: emptyTotals(),
  }

  for (const trip of detail.trips) {
    const key: ShiftKey = trip.shift === 'afternoon' || trip.shift === 'night' ? trip.shift : 'unassigned'
    result[key].trips += 1
    result[key].orders += trip.routes.length
    result[key].variableValueCents += trip.valueCents
  }
  for (const allowance of detail.allowances) {
    const key: ShiftKey =
      allowance.shift === 'afternoon' || allowance.shift === 'night' ? allowance.shift : 'unassigned'
    result[key].allowanceCents += allowance.valueCents
    if (key === 'night' && allowance.earlyEntry) {
      result[key].earlyEntryBonusCents += 1000
    }
  }

  for (const totals of Object.values(result)) {
    totals.totalValueCents =
      totals.variableValueCents + totals.allowanceCents + totals.earlyEntryBonusCents
  }
  return result
}

export function buildPdfDailySummaries(detail: DelivererDetail): PdfBlock[] {
  const rows = new Map<string, PdfBlock>()

  for (const trip of detail.trips) {
    const date = getBusinessDate(trip.registeredAt)
    const row = rows.get(date) ?? emptyPdfBlock(date)
    row.trips += 1
    row.orders += trip.routes.length
    row.routesCents += trip.valueCents
    rows.set(date, row)
  }
  for (const allowance of detail.allowances) {
    const row = rows.get(allowance.date) ?? emptyPdfBlock(allowance.date)
    row.allowanceCents += allowance.valueCents
    if (allowance.shift === 'night' && allowance.earlyEntry) {
      row.bonusCents += 1000
    }
    rows.set(allowance.date, row)
  }

  const result: PdfBlock[] = []
  for (let date = detail.period.startDate; date <= detail.period.endDate; date = addDays(date, 1)) {
    const row = rows.get(date) ?? emptyPdfBlock(date)
    row.totalCents = row.routesCents + row.allowanceCents + row.bonusCents
    result.push(row)
  }
  return result
}

export function buildPdfMonthSummaries(detail: DelivererDetail): PdfBlock[] {
  const daily = buildPdfDailySummaries(detail)
  const lastDay = detail.period.endDate.slice(-2)
  const blocks: PdfBlock[] = []
  const starts = [1, 8, 15, 22, 29]

  for (const startDay of starts) {
    if (startDay > Number(lastDay)) break
    const endDay = Math.min(startDay + 6, Number(lastDay))
    const firstDate = `${detail.period.startDate.slice(0, 8)}${String(startDay).padStart(2, '0')}`
    const lastDate = `${detail.period.endDate.slice(0, 8)}${String(endDay).padStart(2, '0')}`
    const range = daily.filter((row) => row.label >= firstDate && row.label <= lastDate)
    blocks.push({
      label: `${String(startDay).padStart(2, '0')} a ${String(endDay).padStart(2, '0')}`,
      ...sumPdfBlocks(range),
    })
  }
  return blocks
}

function emptyTotals(): ReportTotals {
  return {
    orders: 0,
    trips: 0,
    variableValueCents: 0,
    allowanceCents: 0,
    earlyEntryBonusCents: 0,
    totalValueCents: 0,
  }
}

function emptyPdfBlock(label: string): PdfBlock {
  return { label, trips: 0, orders: 0, routesCents: 0, allowanceCents: 0, bonusCents: 0, totalCents: 0 }
}

function sumPdfBlocks(rows: PdfBlock[]) {
  return rows.reduce(
    (sum, row) => ({
      trips: sum.trips + row.trips,
      orders: sum.orders + row.orders,
      routesCents: sum.routesCents + row.routesCents,
      allowanceCents: sum.allowanceCents + row.allowanceCents,
      bonusCents: sum.bonusCents + row.bonusCents,
      totalCents: sum.totalCents + row.totalCents,
    }),
    { trips: 0, orders: 0, routesCents: 0, allowanceCents: 0, bonusCents: 0, totalCents: 0 },
  )
}

function money(valueCents: number) {
  return formatCents(valueCents).replace(/\s/g, ' ')
}

function longDate(date: string) {
  const parsed = new Date(`${date}T12:00:00Z`)
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed)
}

function monthLabel(date: string) {
  const parsed = new Date(`${date.slice(0, 7)}-01T12:00:00Z`)
  return new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed)
}

function fileNameSlug(name: string) {
  return name.normalize('NFD').replace(/[^\w]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').toLowerCase()
}

function addFooter(doc: any, pageNumber: number) {
  const width = doc.internal.pageSize.getWidth()
  const height = doc.internal.pageSize.getHeight()
  doc.setDrawColor(226, 232, 240)
  doc.setLineWidth(0.2)
  doc.line(14, height - 14, width - 14, height - 14)
  doc.setTextColor(100, 116, 139)
  doc.setFontSize(8)
  doc.text('Gestao Motoboy', 14, height - 8)
  doc.text(`Pagina ${pageNumber} de ${doc.getNumberOfPages()}`, width - 14, height - 8, { align: 'right' })
}

function addHeader(doc: any, title: string, period: string, recipient: string, generatedAt: string) {
  doc.setFillColor(109, 40, 217)
  doc.roundedRect(14, 10, 182, 24, 3, 3, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(16)
  doc.text('Gestao Motoboy', 20, 20)
  doc.setFontSize(10)
  doc.text(title, 196 - 20, 20, { align: 'right' })
  doc.setFontSize(9)
  doc.text(period, 196 - 20, 27, { align: 'right' })

  doc.setTextColor(30, 41, 59)
  doc.setFontSize(13)
  doc.text(recipient, 14, 45)
  doc.setFontSize(8)
  doc.setTextColor(100, 116, 139)
  doc.text(`Gerado em ${generatedAt}`, 196, 45, { align: 'right' })
  return 52
}

function addMetricCards(doc: any, startY: number, totals: ReportTotals) {
  const cards = [
    ['Total de ganhos', money(totals.totalValueCents)],
    ['Saidas', String(totals.trips)],
    ['Pedidos', String(totals.orders)],
    ['Valor das rotas', money(totals.variableValueCents)],
  ]
  const gap = 3
  const width = (182 - gap * 3) / 4
  cards.forEach(([label, value], index) => {
    const x = 14 + index * (width + gap)
    doc.setFillColor(245, 243, 255)
    doc.setDrawColor(221, 214, 254)
    doc.roundedRect(x, startY, width, 24, 2, 2, 'FD')
    doc.setTextColor(109, 40, 217)
    doc.setFontSize(8)
    doc.text(label, x + width / 2, startY + 8, { align: 'center' })
    doc.setTextColor(30, 41, 59)
    doc.setFontSize(12)
    doc.text(value, x + width / 2, startY + 17, { align: 'center' })
  })
  return startY + 30
}

function addComposition(doc: any, autoTable: any, startY: number, totals: ReportTotals) {
  doc.setTextColor(30, 41, 59)
  doc.setFontSize(11)
  doc.text('Composicao dos ganhos', 14, startY)
  autoTable(doc, {
    startY: startY + 4,
    margin: { left: 14, right: 14 },
    head: [['Descricao', 'Valor']],
    body: [
      ['Rotas', money(totals.variableValueCents)],
      ['Diarias', money(totals.allowanceCents)],
      ['Adicionais', money(totals.earlyEntryBonusCents)],
      ['Total geral', money(totals.totalValueCents)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [109, 40, 217], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [250, 250, 252] },
    columnStyles: { 1: { halign: 'right' } },
  })
  return (doc as any).lastAutoTable.finalY
}

function addShiftTable(doc: any, autoTable: any, startY: number, shifts: Record<ShiftKey, ReportTotals>) {
  doc.setTextColor(30, 41, 59)
  doc.setFontSize(11)
  doc.text('Resumo por turno', 14, startY)
  const rows = (['afternoon', 'night'] as const).map((key) => {
    const totals = shifts[key]
    return [
      key === 'afternoon' ? 'Tarde' : 'Noite',
      String(totals.trips),
      String(totals.orders),
      money(totals.variableValueCents),
      money(totals.allowanceCents),
      money(totals.earlyEntryBonusCents),
      money(totals.totalValueCents),
    ]
  })
  const total = (Object.values(shifts) as ShiftSummary[]).reduce(
    (sum, shift) => ({
      trips: sum.trips + shift.trips,
      orders: sum.orders + shift.orders,
      variableValueCents: sum.variableValueCents + shift.variableValueCents,
      allowanceCents: sum.allowanceCents + shift.allowanceCents,
      earlyEntryBonusCents: sum.earlyEntryBonusCents + shift.earlyEntryBonusCents,
      totalValueCents: sum.totalValueCents + shift.totalValueCents,
    }),
    emptyTotals(),
  )
  rows.push(['Total', String(total.trips), String(total.orders), money(total.variableValueCents), money(total.allowanceCents), money(total.earlyEntryBonusCents), money(total.totalValueCents)])
  autoTable(doc, {
    startY: startY + 4,
    margin: { left: 14, right: 14 },
    head: [['Turno', 'Saidas', 'Pedidos', 'Rotas', 'Diaria', 'Adicionais', 'Total']],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: [109, 40, 217], textColor: [255, 255, 255], fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 2.5 },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right', fontStyle: 'bold' } },
  })
  return (doc as any).lastAutoTable.finalY
}

function generatedAtLabel() {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Bahia',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date()).replace(',', '')
}

export async function downloadDelivererPdf(detail: DelivererDetail) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF()
  const shifts = buildShiftSummaries(detail)
  const generatedAt = generatedAtLabel()
  let periodText: string
  if (detail.period.type === 'day') periodText = `Data: ${formatDate(detail.period.startDate)}`
  else if (detail.period.type === 'week') periodText = `Periodo: ${periodLabel(detail.period)}`
  else periodText = `Mes: ${monthLabel(detail.period.startDate)}`

  let y = addHeader(doc, 'Relatorio de ganhos', periodText, `Entregador: ${detail.deliverer.name}`, generatedAt)
  y = addMetricCards(doc, y, detail.totals)
  y = addComposition(doc, autoTable, y + 2, detail.totals) + 8

  if (detail.period.type === 'day') {
    addShiftTable(doc, autoTable, y, shifts)
  } else if (detail.period.type === 'week') {
    doc.setTextColor(30, 41, 59)
    doc.setFontSize(11)
    doc.text('Resumo diario da semana', 14, y)
    const daily = buildPdfDailySummaries(detail)
    const total = sumPdfBlocks(daily)
    const body = daily.map((row) => [
      longDate(row.label),
      String(row.trips),
      String(row.orders),
      money(row.routesCents),
      money(row.allowanceCents),
      money(row.bonusCents),
      money(row.totalCents),
    ])
    body.push(['Total', String(total.trips), String(total.orders), money(total.routesCents), money(total.allowanceCents), money(total.bonusCents), money(total.totalCents)])
    autoTable(doc, {
      startY: y + 4,
      margin: { left: 14, right: 14 },
      head: [['Dia', 'Saidas', 'Pedidos', 'Rotas', 'Diarias', 'Adicionais', 'Total']],
      body,
      theme: 'grid',
      headStyles: { fillColor: [109, 40, 217], textColor: [255, 255, 255], fontSize: 8 },
      styles: { fontSize: 8, cellPadding: 2.2 },
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right', fontStyle: 'bold' } },
    })
  } else {
    doc.setTextColor(30, 41, 59)
    doc.setFontSize(11)
    doc.text('Resumo por semana do mes', 14, y)
    const blocks = buildPdfMonthSummaries(detail)
    const total = sumPdfBlocks(blocks)
    const body = blocks.map((row) => [
      row.label,
      String(row.trips),
      String(row.orders),
      money(row.routesCents),
      money(row.allowanceCents),
      money(row.bonusCents),
      money(row.totalCents),
    ])
    body.push(['Total', String(total.trips), String(total.orders), money(total.routesCents), money(total.allowanceCents), money(total.bonusCents), money(total.totalCents)])
    autoTable(doc, {
      startY: y + 4,
      margin: { left: 14, right: 14 },
      head: [['Semana', 'Saidas', 'Pedidos', 'Rotas', 'Diarias', 'Adicionais', 'Total']],
      body,
      theme: 'grid',
      headStyles: { fillColor: [109, 40, 217], textColor: [255, 255, 255], fontSize: 8 },
      styles: { fontSize: 8, cellPadding: 2.2 },
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right', fontStyle: 'bold' } },
    })
  }

  for (let page = 1; page <= doc.getNumberOfPages(); page += 1) {
    doc.setPage(page)
    addFooter(doc, page)
  }

  const slug = fileNameSlug(detail.deliverer.name)
  const dates = detail.period.startDate === detail.period.endDate
    ? detail.period.startDate
    : `${detail.period.startDate}_a_${detail.period.endDate}`
  doc.save(`relatorio-${slug}-${dates}.pdf`)
}

export async function downloadConsolidatedReportPdf(report: Report) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF()
  const generatedAt = generatedAtLabel()
  let periodText: string
  if (report.period.type === 'day') periodText = `Data: ${formatDate(report.period.startDate)}`
  else if (report.period.type === 'week') periodText = `Periodo: ${formatDate(report.period.startDate)} a ${formatDate(report.period.endDate)}`
  else periodText = `Mes: ${monthLabel(report.period.startDate)}`

  let y = addHeader(doc, 'Relatorio consolidado', periodText, 'Todos os entregadores', generatedAt)
  y = addMetricCards(doc, y, report.totals)

  doc.setTextColor(30, 41, 59)
  doc.setFontSize(11)
  doc.text('Composicao dos ganhos', 14, y + 2)
  autoTable(doc, {
    startY: y + 6,
    margin: { left: 14, right: 14 },
    head: [['Descricao', 'Valor']],
    body: [
      ['Rotas', money(report.totals.variableValueCents)],
      ['Diarias', money(report.totals.allowanceCents)],
      ['Adicionais', money(report.totals.earlyEntryBonusCents)],
      ['Ganhos turno da tarde', money(report.deliverers.reduce((sum, deliverer) => sum + deliverer.shifts.afternoon.totalValueCents, 0))],
      ['Ganhos turno da noite', money(report.deliverers.reduce((sum, deliverer) => sum + deliverer.shifts.night.totalValueCents, 0))],
      ['Total geral', money(report.totals.totalValueCents)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [109, 40, 217], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [250, 250, 252] },
    columnStyles: { 1: { halign: 'right' } },
  })
  y = (doc as any).lastAutoTable.finalY + 8

  doc.setFontSize(11)
  doc.setTextColor(30, 41, 59)
  doc.text('Fechamento por entregador', 14, y)
  const delivererBody = report.deliverers.map((deliverer) => [
    deliverer.name,
    String(deliverer.trips),
    String(deliverer.orders),
    money(deliverer.variableValueCents),
    money(deliverer.allowanceCents),
    money(deliverer.earlyEntryBonusCents),
    money(deliverer.totalValueCents),
  ])
  delivererBody.push([
    'Total',
    String(report.totals.trips),
    String(report.totals.orders),
    money(report.totals.variableValueCents),
    money(report.totals.allowanceCents),
    money(report.totals.earlyEntryBonusCents),
    money(report.totals.totalValueCents),
  ])
  autoTable(doc, {
    startY: y + 4,
    margin: { left: 14, right: 14 },
    head: [['Entregador', 'Saidas', 'Pedidos', 'Rotas', 'Diarias', 'Adicionais', 'Total']],
    body: delivererBody,
    theme: 'grid',
    headStyles: { fillColor: [109, 40, 217], textColor: [255, 255, 255], fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 2.2 },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right', fontStyle: 'bold' } },
  })
  y = (doc as any).lastAutoTable.finalY + 8

  if (report.period.type === 'week') {
    doc.setFontSize(11)
    doc.text('Resumo diario da semana', 14, y)
    const body = report.byDate.map((day) => [
      longDate(day.date),
      String(day.totals.trips),
      String(day.totals.orders),
      money(day.totals.variableValueCents),
      money(day.totals.allowanceCents),
      money(day.totals.earlyEntryBonusCents),
      money(day.totals.totalValueCents),
    ])
    body.push(['Total', String(report.totals.trips), String(report.totals.orders), money(report.totals.variableValueCents), money(report.totals.allowanceCents), money(report.totals.earlyEntryBonusCents), money(report.totals.totalValueCents)])
    autoTable(doc, {
      startY: y + 4,
      margin: { left: 14, right: 14 },
      head: [['Dia', 'Saidas', 'Pedidos', 'Rotas', 'Diarias', 'Adicionais', 'Total']],
      body,
      theme: 'grid',
      headStyles: { fillColor: [109, 40, 217], textColor: [255, 255, 255], fontSize: 8 },
      styles: { fontSize: 8, cellPadding: 2.2 },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
        6: { halign: 'right', fontStyle: 'bold' },
      },
    })
  } else if (report.period.type === 'month') {
    doc.setFontSize(11)
    doc.text('Resumo por semana do mes', 14, y)
    const blocks: PdfBlock[] = []
    const lastDay = Number(report.period.endDate.slice(-2))
    for (const startDay of [1, 8, 15, 22, 29]) {
      if (startDay > lastDay) break
      const endDay = Math.min(startDay + 6, lastDay)
      const prefix = report.period.startDate.slice(0, 8)
      const startDate = `${prefix}${String(startDay).padStart(2, '0')}`
      const endDate = `${prefix}${String(endDay).padStart(2, '0')}`
      const inRange = report.byDate.filter((day) => day.date >= startDate && day.date <= endDate)
      const total = inRange.reduce((sum, day) => ({
        trips: sum.trips + day.totals.trips,
        orders: sum.orders + day.totals.orders,
        routesCents: sum.routesCents + day.totals.variableValueCents,
        allowanceCents: sum.allowanceCents + day.totals.allowanceCents,
        bonusCents: sum.bonusCents + day.totals.earlyEntryBonusCents,
        totalCents: sum.totalCents + day.totals.totalValueCents,
      }), { trips: 0, orders: 0, routesCents: 0, allowanceCents: 0, bonusCents: 0, totalCents: 0 })
      blocks.push({ label: `${String(startDay).padStart(2, '0')} a ${String(endDay).padStart(2, '0')}`, ...total })
    }
    const body = blocks.map((row) => [row.label, String(row.trips), String(row.orders), money(row.routesCents), money(row.allowanceCents), money(row.bonusCents), money(row.totalCents)])
    body.push(['Total', String(report.totals.trips), String(report.totals.orders), money(report.totals.variableValueCents), money(report.totals.allowanceCents), money(report.totals.earlyEntryBonusCents), money(report.totals.totalValueCents)])
    autoTable(doc, {
      startY: y + 4,
      margin: { left: 14, right: 14 },
      head: [['Semana', 'Saidas', 'Pedidos', 'Rotas', 'Diarias', 'Adicionais', 'Total']],
      body,
      theme: 'grid',
      headStyles: { fillColor: [109, 40, 217], textColor: [255, 255, 255], fontSize: 8 },
      styles: { fontSize: 8, cellPadding: 2.2 },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
        6: { halign: 'right', fontStyle: 'bold' },
      },
    })
  }

  for (let page = 1; page <= doc.getNumberOfPages(); page += 1) {
    doc.setPage(page)
    addFooter(doc, page)
  }

  const dates = report.period.startDate === report.period.endDate
    ? report.period.startDate
    : `${report.period.startDate}_a_${report.period.endDate}`
  doc.save(`relatorio-consolidado-${dates}.pdf`)
}
