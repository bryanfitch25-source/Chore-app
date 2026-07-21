import { useState } from 'react'
import { useApp } from '../context/AppContext'
import { PinModal } from '../components/PinModal'
import { colorFor, COLOR_OPTIONS } from '../utils/colors'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import type { Member } from '../types'

const AVATAR_OPTIONS = ['🧑', '👦', '👧', '👩', '🧔', '👨', '🧓', '🐶', '🐱', '🦸']

type FormState = { name: string; role: 'parent' | 'child'; avatar: string; color: string }

export function Settings() {
  const { members, currentMember, parentUnlocked, addMember, updateMember, removeMember, selectMember } = useApp()
  const [showPin, setShowPin] = useState(false)
  const [editing, setEditing] = useState<'new' | Member | null>(null)
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>({ name: '', role: 'child', avatar: AVATAR_OPTIONS[0], color: COLOR_OPTIONS[0] })

  const isParent = currentMember?.role === 'parent'
  const canManage = isParent && parentUnlocked

  function startNew() {
    setForm({ name: '', role: 'child', avatar: AVATAR_OPTIONS[0], color: COLOR_OPTIONS[0] })
    setEditing('new')
    if (!canManage) setShowPin(true)
  }

  function startEdit(m: Member) {
    setForm({ name: m.name, role: m.role, avatar: m.avatar, color: m.color })
    setEditing(m)
    if (!canManage) setShowPin(true)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) return
    if (editing === 'new') {
      await addMember({ name: form.name.trim(), role: form.role, avatar: form.avatar, color: form.color })
    } else if (editing) {
      await updateMember(editing.id, { name: form.name.trim(), role: form.role, avatar: form.avatar, color: form.color })
    }
    setEditing(null)
  }

  return (
    <div className="space-y-4 py-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Family</h2>
        <button onClick={startNew} className="flex items-center gap-1 rounded-full bg-indigo-600 px-3 py-1.5 text-sm text-white">
          <Plus size={16} /> Add
        </button>
      </div>

      <div className="space-y-2">
        {members.map((m) => {
          const c = colorFor(m.color)
          return (
            <div key={m.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <span className={`flex h-10 w-10 items-center justify-center rounded-full text-xl ${c.bg}`}>{m.avatar}</span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{m.name}</p>
                <p className="text-xs capitalize text-slate-500">
                  {m.role} · {m.points} pts
                </p>
              </div>
              <div className="flex gap-1">
                <button onClick={() => startEdit(m)} className="rounded-full p-2 text-slate-400 hover:text-indigo-600">
                  <Pencil size={16} />
                </button>
                <button
                  onClick={() => {
                    if (canManage) removeMember(m.id)
                    else {
                      setPendingDeleteId(m.id)
                      setShowPin(true)
                    }
                  }}
                  className="rounded-full p-2 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          )
        })}
      </div>

      <button
        onClick={() => selectMember(null)}
        className="w-full rounded-lg border border-slate-300 py-2 text-sm dark:border-slate-700"
      >
        Switch profile
      </button>

      {showPin && (
        <PinModal
          onClose={() => {
            setShowPin(false)
            if (pendingDeleteId) setPendingDeleteId(null)
            else if (!canManage) setEditing(null)
          }}
          onSuccess={() => {
            if (pendingDeleteId) {
              removeMember(pendingDeleteId)
              setPendingDeleteId(null)
            }
          }}
        />
      )}

      {editing && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center">
          <form
            onSubmit={submit}
            className="w-full max-w-sm space-y-3 rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl dark:bg-slate-900"
          >
            <h3 className="text-lg font-semibold">{editing === 'new' ? 'Add family member' : 'Edit member'}</h3>
            <input
              placeholder="Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white dark:bg-slate-900 px-3 py-2 dark:border-slate-700"
            />
            <div className="flex gap-2">
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as 'parent' | 'child' })}
                className="flex-1 rounded-lg border border-slate-300 bg-white dark:bg-slate-900 px-3 py-2 dark:border-slate-700"
              >
                <option value="child">Kid</option>
                <option value="parent">Parent</option>
              </select>
              <select
                value={form.avatar}
                onChange={(e) => setForm({ ...form, avatar: e.target.value })}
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
                  onClick={() => setForm({ ...form, color: c })}
                  className={`h-8 w-8 rounded-full ${colorFor(c).solid} ${form.color === c ? 'ring-2 ring-offset-2' : ''}`}
                />
              ))}
            </div>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="flex-1 rounded-lg border border-slate-300 py-2 text-sm dark:border-slate-700">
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
