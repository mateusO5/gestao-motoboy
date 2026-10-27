const currencyFormatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function formatCents(valueCents: number) {
  return currencyFormatter.format(valueCents / 100)
}
