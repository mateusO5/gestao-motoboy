import { useEffect, useState, type FormEvent } from 'react'

import { Message } from '../../components/Message'
import { formatCents, parseMoneyToCents } from '../../domain/money'
import { getErrorMessage } from '../../services/api/client'
import type { GestaoApi } from '../../services/api/gestaoApi'
import type { WorkShift } from '../../types/api'

type AllowanceCardProps = {
  api: GestaoApi
  delivererId: string
  delivererName: string
}

export function AllowanceCard({ api, delivererId, delivererName }: AllowanceCardProps) {
  const [valueCents, setValueCents] = useState<number | null>(null)
  const [shift, setShift] = useState<WorkShift>('night')
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    api
      .getAllowance(delivererId, shift)
      .then((allowance) => !cancelled && setValueCents(allowance.valueCents))
      .catch((reason: unknown) => !cancelled && setError(getErrorMessage(reason)))

    return () => {
      cancelled = true
    }
  }, [api, delivererId, shift])

  const startEditing = () => {
    setText(((valueCents ?? 0) / 100).toFixed(2).replace('.', ','))
    setError(null)
    setEditing(true)
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    const cents = parseMoneyToCents(text)
    if (cents === null) {
      setError('Informe um valor válido, por exemplo 35,00.')
      return
    }

    setBusy(true)
    setError(null)
    try {
      const allowance = await api.setAllowance(delivererId, cents, shift)
      setValueCents(allowance.valueCents)
      setEditing(false)
    } catch (reason) {
      setError(getErrorMessage(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rounded-2xl border border-emerald-300/30 bg-gradient-to-br from-emerald-500/20 to-violet-500/20 p-5 shadow-lg shadow-black/20">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-wide text-emerald-100">
            Diária de hoje · turno {shift === 'afternoon' ? 'da tarde' : 'da noite'} · {delivererName}
          </div>
          <div className="mt-1 text-3xl font-bold text-white">
            {valueCents === null ? '…' : formatCents(valueCents)}
          </div>
          <p className="mt-1 text-xs text-violet-200">Uma diária por turno com saída; o adicional antecipado é gerenciado no registro.</p>
        </div>

        <label className="text-sm text-violet-100">
          Turno
          <select
            value={shift}
            disabled={editing}
            onChange={(event) => {
              setValueCents(null)
              setShift(event.target.value as WorkShift)
            }}
            className="mt-1 block rounded-xl border border-white/10 bg-[#1c1028] px-3 py-2 text-white"
          >
            <option value="afternoon">Tarde</option>
            <option value="night">Noite</option>
          </select>
        </label>

        {editing ? (
          <form onSubmit={save} className="flex flex-wrap items-end gap-2">
            <label className="text-sm text-violet-100">
              Novo valor (R$)
              <input
                autoFocus
                inputMode="decimal"
                value={text}
                onChange={(event) => setText(event.target.value)}
                className="mt-1 block w-32 rounded-xl border border-white/10 bg-[#1c1028] px-3 py-2 text-white"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-400"
            >
              {busy ? 'Salvando…' : 'Salvar'}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-xl border border-violet-300/40 px-4 py-2 text-sm text-violet-100 hover:bg-white/10"
            >
              Cancelar
            </button>
          </form>
        ) : (
          <button
            type="button"
            disabled={valueCents === null}
            onClick={startEditing}
            className="rounded-xl border border-violet-300/40 px-4 py-2 text-sm font-semibold text-violet-100 hover:bg-white/10"
          >
            Alterar valor
          </button>
        )}
      </div>
      {error && (
        <div className="mt-3">
          <Message kind="error">{error}</Message>
        </div>
      )}
    </div>
  )
}
