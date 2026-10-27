import type { ReactNode } from 'react'

type MessageProps = {
  kind: 'error' | 'success' | 'info'
  children: ReactNode
}

const styles = {
  error: 'border-red-300/40 bg-red-500/15 text-red-100',
  success: 'border-emerald-300/40 bg-emerald-500/15 text-emerald-100',
  info: 'border-white/10 bg-white/5 text-violet-100',
}

export function Message({ kind, children }: MessageProps) {
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm ${styles[kind]}`}>
      {children}
    </div>
  )
}
