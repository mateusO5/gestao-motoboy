import { useState, type FormEvent } from 'react'

import { Message } from '../../components/Message'
import { formatCents, parseMoneyToCents } from '../../domain/money'
import { getErrorMessage } from '../../services/api/client'
import type { GestaoApi } from '../../services/api/gestaoApi'
import type { Deliverer } from '../../types/api'

type DeliverersSectionProps = {
  api: GestaoApi
  deliverers: Deliverer[]
  onChanged: () => Promise<void>
}

const inputClassName = 'rounded-xl border border-white/10 bg-[#1c1028] px-3 py-2 text-white'
const secondaryButton = 'rounded-lg border border-violet-300/40 px-3 py-1.5 text-sm text-violet-100 hover:bg-white/10'

export function DeliverersSection({ api, deliverers, onChanged }: DeliverersSectionProps) {
  const [newName, setNewName] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editAllowance, setEditAllowance] = useState('')
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  // Executa uma alteração, recarrega a lista e informa o resultado ao usuário.
  const run = async (action: () => Promise<unknown>, successMessage: string) => {
    setBusy(true)
    setError(null)
    setSuccess(null)

    try {
      await action()
      await onChanged()
      setSuccess(successMessage)
      return true
    } catch (reason) {
      setError(getErrorMessage(reason))
      return false
    } finally {
      setBusy(false)
    }
  }

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault()
    if (await run(() => api.createDeliverer(newName.trim()), 'Entregador cadastrado.')) {
      setNewName('')
    }
  }

  const handleRename = async (event: FormEvent, deliverer: Deliverer) => {
    event.preventDefault()
    const dailyAllowanceCents = parseMoneyToCents(editAllowance)
    if (dailyAllowanceCents === null) {
      setError('Informe uma diária válida, por exemplo 35,00.')
      return
    }

    const changes = { name: editName.trim(), dailyAllowanceCents }
    if (await run(() => api.updateDeliverer(deliverer.id, changes), 'Entregador atualizado.')) {
      setEditingId(null)
    }
  }

  const handleActive = async (deliverer: Deliverer, active: boolean) => {
    const message = active ? 'Entregador reativado.' : 'Entregador desativado. O histórico foi preservado.'
    await run(() => api.updateDeliverer(deliverer.id, { active }), message)
    setConfirmingId(null)
  }

  return (
    <section aria-labelledby="deliverers-title" className="space-y-5">
      <div>
        <h2 id="deliverers-title" className="text-2xl font-semibold text-white">Entregadores</h2>
        <p className="mt-1 text-sm text-violet-200">
          Entregadores desativados não recebem novas saídas, mas continuam nos relatórios.
        </p>
      </div>

      {error && <Message kind="error">{error}</Message>}
      {success && <Message kind="success">{success}</Message>}

      <form onSubmit={handleCreate} className="flex flex-wrap items-end gap-3">
        <label className="text-sm text-violet-200">
          Novo entregador
          <input
            required
            maxLength={100}
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            className={`${inputClassName} mt-1 block`}
          />
        </label>
        <button
          type="submit"
          disabled={busy || !newName.trim()}
          className="rounded-xl bg-violet-500 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-400 disabled:hover:bg-violet-500"
        >
          Cadastrar
        </button>
      </form>

      <ul className="divide-y divide-white/10 rounded-xl border border-white/10">
        {deliverers.map((deliverer) => (
          <li key={deliverer.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            {editingId === deliverer.id ? (
              <form onSubmit={(event) => handleRename(event, deliverer)} className="flex flex-wrap items-center gap-2">
                <label className="sr-only" htmlFor={`edit-${deliverer.id}`}>Nome do entregador</label>
                <input
                  id={`edit-${deliverer.id}`}
                  required
                  maxLength={100}
                  value={editName}
                  onChange={(event) => setEditName(event.target.value)}
                  className={inputClassName}
                />
                <label className="sr-only" htmlFor={`allowance-${deliverer.id}`}>Diária padrão (R$)</label>
                <input
                  id={`allowance-${deliverer.id}`}
                  required
                  inputMode="decimal"
                  placeholder="Diária (R$)"
                  value={editAllowance}
                  onChange={(event) => setEditAllowance(event.target.value)}
                  className={` w-28`}
                />
                <button type="submit" disabled={busy || !editName.trim()} className={secondaryButton}>Salvar</button>
                <button type="button" onClick={() => setEditingId(null)} className={secondaryButton}>Cancelar</button>
              </form>
            ) : (
              <div className="flex items-center gap-3">
                <span className="font-medium text-white">{deliverer.name}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    deliverer.active ? 'bg-emerald-500/20 text-emerald-100' : 'bg-white/10 text-violet-300'
                  }`}
                >
                  {deliverer.active ? 'Ativo' : 'Inativo'}
                </span>
                <span className="text-sm text-violet-300">Diária padrão: {formatCents(deliverer.dailyAllowanceCents)}</span>
              </div>
            )}

            {editingId !== deliverer.id && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setEditingId(deliverer.id)
                    setEditName(deliverer.name)
                    setEditAllowance((deliverer.dailyAllowanceCents / 100).toFixed(2).replace('.', ','))
                    setConfirmingId(null)
                  }}
                  className={secondaryButton}
                >
                  Editar
                </button>

                {!deliverer.active && (
                  <button type="button" disabled={busy} onClick={() => handleActive(deliverer, true)} className={secondaryButton}>
                    Reativar
                  </button>
                )}

                {deliverer.active && confirmingId !== deliverer.id && (
                  <button type="button" disabled={busy} onClick={() => setConfirmingId(deliverer.id)} className={secondaryButton}>
                    Desativar
                  </button>
                )}

                {deliverer.active && confirmingId === deliverer.id && (
                  <>
                    <span className="text-sm text-violet-200">Desativar {deliverer.name}?</span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleActive(deliverer, false)}
                      className="rounded-lg bg-red-500/80 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-500"
                    >
                      Confirmar
                    </button>
                    <button type="button" onClick={() => setConfirmingId(null)} className={secondaryButton}>Cancelar</button>
                  </>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
