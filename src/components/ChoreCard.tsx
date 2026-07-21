import { Check, Clock, Undo2 } from 'lucide-react'
import type { Chore, Completion } from '../types'

interface Props {
  chore: Chore
  completion?: Completion
  onComplete: () => void
  onUndo: () => void
  assigneeLabel?: string
}

export function ChoreCard({ chore, completion, onComplete, onUndo, assigneeLabel }: Props) {
  const done = !!completion
  const pending = done && !completion!.approved

  return (
    <div
      className={`flex items-center gap-3 rounded-xl border p-3 transition ${
        done
          ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40'
          : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
      }`}
    >
      <button
        onClick={done ? onUndo : onComplete}
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 ${
          done
            ? 'border-emerald-500 bg-emerald-500 text-white'
            : 'border-slate-300 text-transparent dark:border-slate-700'
        }`}
        aria-label={done ? 'Undo' : 'Mark complete'}
      >
        {done ? pending ? <Clock size={18} /> : <Check size={18} /> : null}
      </button>

      <div className="min-w-0 flex-1">
        <p className={`truncate font-medium ${done ? 'line-through decoration-slate-400' : ''}`}>
          {chore.title}
        </p>
        <p className="text-xs text-slate-500">
          {chore.points} pts{assigneeLabel ? ` · ${assigneeLabel}` : ''}
          {pending ? ' · waiting for approval' : ''}
        </p>
      </div>

      {done && (
        <button onClick={onUndo} className="p-1 text-slate-400 hover:text-slate-600" aria-label="Undo">
          <Undo2 size={16} />
        </button>
      )}
    </div>
  )
}
