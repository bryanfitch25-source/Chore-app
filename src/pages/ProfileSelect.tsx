import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { colorFor, COLOR_OPTIONS } from '../utils/colors'

const AVATAR_OPTIONS = ['🧑', '👦', '👧', '👩', '🧔', '👨', '🧓', '🐶', '🐱', '🦸']

export function ProfileSelect() {
  const { members, selectMember, addMember, ready, error, clearError } = useApp()
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [role, setRole] = useState<'parent' | 'child'>('child')
  const [avatar, setAvatar] = useState(AVATAR_OPTIONS[0])
  const [color, setColor] = useState<(typeof COLOR_OPTIONS)[number]>(COLOR_OPTIONS[0])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    await addMember({ name: name.trim(), role, avatar, color })
    setName('')
    setAdding(false)
  }

  if (!ready) {
    return <div className="pt-24 text-center text-slate-400">Loading…</div>
  }

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-8 px-6 py-12">
      <div className="text-center">
        <h1 className="text-2xl font-bold">🏡 Family Chores</h1>
        <p className="text-slate-500">Who's doing chores?</p>
      </div>

      {error && (
        <div className="flex w-full max-w-sm items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-left text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          <span className="flex-1">{error}</span>
          <button onClick={clearError} aria-label="Dismiss" className="shrink-0">
            ✕
          </button>
        </div>
      )}

      <div className="grid w-full max-w-sm grid-cols-2 gap-4">
        {members.map((m) => {
          const c = colorFor(m.color)
          return (
            <button
              key={m.id}
              onClick={() => {
                selectMember(m.id)
                navigate('/')
              }}
              className={`flex flex-col items-center gap-2 rounded-2xl border border-slate-200 p-4 shadow-sm dark:border-slate-800 ${c.bg}`}
            >
              <span className="text-4xl">{m.avatar}</span>
              <span className={`font-semibold ${c.text}`}>{m.name}</span>
              <span className="text-xs text-slate-500">{m.points} pts</span>
            </button>
          )
        })}
      </div>

      {!adding && (
        <button
          onClick={() => setAdding(true)}
          className="text-sm font-medium text-indigo-600 dark:text-indigo-400"
        >
          + Add a family member
        </button>
      )}

      {adding && (
        <form onSubmit={submit} className="w-full max-w-sm space-y-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
          <input
            autoFocus
            placeholder="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white dark:bg-slate-900 px-3 py-2 dark:border-slate-700"
          />
          <div className="flex gap-2">
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as 'parent' | 'child')}
              className="flex-1 rounded-lg border border-slate-300 bg-white dark:bg-slate-900 px-3 py-2 dark:border-slate-700"
            >
              <option value="child">Kid</option>
              <option value="parent">Parent</option>
            </select>
            <select
              value={avatar}
              onChange={(e) => setAvatar(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white dark:bg-slate-900 px-3 py-2 dark:border-slate-700"
            >
              {AVATAR_OPTIONS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            {COLOR_OPTIONS.map((c) => (
              <button
                type="button"
                key={c}
                onClick={() => setColor(c)}
                className={`h-8 w-8 rounded-full ${colorFor(c).solid} ${color === c ? 'ring-2 ring-offset-2' : ''}`}
              />
            ))}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="flex-1 rounded-lg border border-slate-300 py-2 text-sm dark:border-slate-700"
            >
              Cancel
            </button>
            <button type="submit" className="flex-1 rounded-lg bg-indigo-600 py-2 text-sm text-white">
              Add
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
