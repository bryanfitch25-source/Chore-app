import { useState } from 'react'
import { useApp } from '../context/AppContext'

export function PinModal({ onClose, onSuccess }: { onClose: () => void; onSuccess?: () => void }) {
  const { unlockParent } = useApp()
  const [pin, setPin] = useState('')
  const [error, setError] = useState(false)

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (unlockParent(pin)) {
      onSuccess?.()
      onClose()
    } else {
      setError(true)
      setPin('')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={submit}
        className="w-full max-w-xs rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-900"
      >
        <h2 className="mb-1 text-lg font-semibold">Parent PIN</h2>
        <p className="mb-4 text-sm text-slate-500">Enter the parent PIN to continue.</p>
        <input
          autoFocus
          type="password"
          inputMode="numeric"
          value={pin}
          onChange={(e) => {
            setPin(e.target.value)
            setError(false)
          }}
          className={`w-full rounded-lg border px-3 py-2 text-center text-xl tracking-widest outline-none ${
            error ? 'border-rose-400' : 'border-slate-300 dark:border-slate-700'
          } bg-white dark:bg-slate-900`}
        />
        {error && <p className="mt-2 text-sm text-rose-500">Incorrect PIN, try again.</p>}
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-lg border border-slate-300 py-2 text-sm dark:border-slate-700"
          >
            Cancel
          </button>
          <button type="submit" className="flex-1 rounded-lg bg-indigo-600 py-2 text-sm text-white">
            Unlock
          </button>
        </div>
      </form>
    </div>
  )
}
