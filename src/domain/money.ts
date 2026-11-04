const currencyFormatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function formatCents(valueCents: number) {
  return currencyFormatter.format(valueCents / 100)
}

// Converte "35", "35,5" ou "35.50" em centavos; retorna null quando o texto não é um valor válido.
export function parseMoneyToCents(text: string) {
  const normalized = text.trim().replace(/^R\$\s*/, '').replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null
  }
  return Math.round(Number(normalized) * 100)
}
