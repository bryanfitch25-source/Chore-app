import { useState } from 'react'
import { useApp } from '../context/AppContext'
import { PinModal } from '../components/PinModal'
import { useAdminAction } from '../hooks/useAdminAction'
import type { Chore, Frequency } from '../types'
import { colorFor } from '../utils/colors'
import { Pencil, Plus, Trash2 } from 'lucide-react'

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const QUICK_ADD = [
  { icon: '🛏️', title: 'Make bed', points: 3 },
  { icon: '🦷', title: 'Brush teeth', points: 2 },
  { icon: '🍽️', title: 'Set the table', points: 3 },
  { icon: '🧽', title: 'Wash dishes', points: 5 },
  { icon: '🗑️', title: 'Take out trash', points: 5 },
  { icon: '🐾', title: 'Feed the pet', points: 3 },
  { icon: '🧺', title: 'Laundry', points: 8 },
  { icon: '🧹', title: 'Vacuum', points: 8 },
  { icon: '📚', title: 'Homework', points: 10 },
  { icon: '🧸', title: 'Tidy room', points: 5 },
]

type FormState = {
  title: string
  description: string
  points: number
  assignedTo: string
  freqType: 'daily' | 'weekly' | 'once'
  days: number[]
  date: string
  requiresApproval: boolean
}

const emptyForm: FormState = {
  title: '',
  description: '',
  points: 5,
  assignedTo: 'anyone',
  freqType: 'daily',
  days: [1, 2, 3, 4, 5],
  date: new Date().toISOString().slice(0, 10),
  requiresApproval: false,
}

export function Chores() {
  const { chores, members, addChore, updateChore, removeChore } = useApp()
  const { isParent, showPin, requireAuth, handlePinSuccess, handlePinClose } = useAdminAction()
  const [editing, setEditing] = useState<Chore | null | 'new'>(null)
  const [form, setForm] = useState<FormState>(emptyForm)

  function startNew() {
    setForm(emptyForm)
    setEditing('new')
  }

  function startEdit(chore: Chore) {
    setForm({
      title: chore.title,
      description: chore.description ?? '',
      points: chore.points,
      assignedTo: chore.assignedTo,
      freqType: chore.frequency.type,
      days: chore.frequency.type === 'weekly' ? chore.frequency.days : [1, 2, 3, 4, 5],
      date: chore.frequency.type === 'once' ? chore.frequency.date : new Date().toISOString().slice(0, 10),
      requiresApproval: chore.requiresApproval,
    })
    setEditing(chore)
  }

  function applyQuickAdd(preset: (typeof QUICK_ADD)[number]) {
    setForm((f) => ({ ...f, title: preset.title, points: preset.points }))
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.title.trim()) return
    let frequency: Frequency
    if (form.freqType === 'daily') frequency = { type: 'daily' }
    else if (form.freqType === 'weekly') frequency = { type: 'weekly', days: form.days }
    else frequency = { type: 'once', date: form.date }

    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || undefined,
      points: Number(form.points) || 0,
      assignedTo: form.assignedTo,
      frequency,
      active: true,
      requiresApproval: form.requiresApproval,
    }

    const wasNew = editing === 'new'
    const editingId = editing !== 'new' && editing ? editing.id : null

    requireAuth(() => {
      if (wasNew) addChore(payload)
      else if (editingId) updateChore(editingId, payload)
    })
    setEditing(null)
  }

  function toggleDay(d: number) {
    setForm((f) => ({
      ...f,
      days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d].sort(),
    }))
  }

  return (
    <div className="space-y-4 py-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Chores</h2>
        {isParent && (
          <button
            onClick={startNew}
            className="flex items-center gap-1 rounded-full bg-indigo-600 px-3 py-1.5 text-sm text-white"
          >
            <Plus size={16} /> Add
          </button>
        )}
      </div>

      <div className="space-y-2">
        {chores.map((chore) => {
          const assignee = members.find((m) => m.id === chore.assignedTo)
          const c = assignee ? colorFor(assignee.color) : null
          return (
            <div
              key={chore.id}
              className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium">{chore.title}</p>
                <p className="text-xs text-slate-500">
                  {chore.points} pts ·{' '}
                  {chore.frequency.type === 'daily'
                    ? 'Every day'
                    : chore.frequency.type === 'weekly'
                      ? chore.frequency.days.map((d) => DAYS[d]).join(', ')
                      : chore.frequency.date}
                  {' · '}
                  {assignee ? (
                    <span className={c?.text}>
                      {assignee.avatar} {assignee.name}
                    </span>
                  ) : (
                    'Anyone'
                  )}
                  {chore.requiresApproval ? ' · needs approval' : ''}
                </p>
              </div>
              {isParent && (
                <div className="flex gap-1">
                  <button
                    onClick={() => startEdit(chore)}
                    className="rounded-full p-2 text-slate-400 hover:text-indigo-600"
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    onClick={() => requireAuth(() => removeChore(chore.id))}
                    className="rounded-full p-2 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )}
            </div>
          )
        })}
        {chores.length === 0 && <p className="text-sm text-slate-400">No chores yet. Add one!</p>}
      </div>

      {showPin && <PinModal onClose={handlePinClose} onSuccess={handlePinSuccess} />}

      {editing && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center">
          <form
            onSubmit={submit}
            className="max-h-[90svh] w-full max-w-sm space-y-3 overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl dark:bg-slate-900"
          >
            <h3 className="text-lg font-semibold">{editing === 'new' ? 'New chore' : 'Edit chore'}</h3>

            {editing === 'new' && (
              <div>
                <p className="mb-1.5 text-xs font-medium text-slate-500">Quick add</p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_ADD.map((preset) => (
                    <button
                      type="button"
                      key={preset.title}
                      onClick={() => applyQuickAdd(preset)}
                      className="rounded-full bg-slate-100 px-2.5 py-1 text-xs dark:bg-slate-800"
                    >
                      {preset.icon} {preset.title}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <input
              placeholder="Title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
            />
            <textarea
              placeholder="Description (optional)"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
            />
            <div className="flex gap-2">
              <input
                type="number"
                min={0}
                value={form.points}
                onChange={(e) => setForm({ ...form, points: Number(e.target.value) })}
                className="w-24 rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
              />
              <select
                value={form.assignedTo}
                onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="anyone">Anyone</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.avatar} {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex gap-2">
              {(['daily', 'weekly', 'once'] as const).map((t) => (
                <button
                  type="button"
                  key={t}
                  onClick={() => setForm({ ...form, freqType: t })}
                  className={`flex-1 rounded-lg py-1.5 text-sm capitalize ${
                    form.freqType === t ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {form.freqType === 'weekly' && (
              <div className="flex flex-wrap gap-1">
                {DAYS.map((d, i) => (
                  <button
                    type="button"
                    key={d}
                    onClick={() => toggleDay(i)}
                    className={`rounded-full px-2.5 py-1 text-xs ${
                      form.days.includes(i) ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            )}

            {form.freqType === 'once' && (
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
              />
            )}

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.requiresApproval}
                onChange={(e) => setForm({ ...form, requiresApproval: e.target.checked })}
              />
              Needs parent approval before points are awarded
            </label>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="flex-1 rounded-lg border border-slate-300 py-2 text-sm dark:border-slate-700"
              >
                Cancel
              </button>
              <button type="submit" className="flex-1 rounded-lg bg-indigo-600 py-2 text-sm text-white">
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
