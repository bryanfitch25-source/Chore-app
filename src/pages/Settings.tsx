import { useEffect, useState } from 'react'
import { useApp } from '../context/AppContext'
import { getCurrentPushSubscription } from '../lib/push'
import { colorFor, COLOR_OPTIONS } from '../utils/colors'
import { Bell, BellOff, KeyRound, Pencil, Trash2 } from 'lucide-react'
import type { Member } from '../types'

const AVATAR_OPTIONS = ['🧑', '👦', '👧', '👩', '🧔', '👨', '🧓', '🐶', '🐱', '🦸']

type FormState = { name: string; role: 'parent' | 'child'; avatar: string; color: string }

function NotificationToggle() {
  const { currentMember, pushAvailable, subscribeToPush, unsubscribeFromPush } = useApp()
  const [subscribed, setSubscribed] = useState(false)
  const [checked, setChecked] = useState(false)

  useEffect(() => {
    getCurrentPushSubscription().then((sub) => {
      setSubscribed(!!sub)
      setChecked(true)
    })
  }, [])

  if (!pushAvailable || !currentMember) return null

  return (
    <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3 dark:border-slate-800">
      <div className="flex items-center gap-2 text-sm">
        {subscribed ? <Bell size={16} className="text-indigo-500" /> : <BellOff size={16} className="text-slate-400" />}
        <span>Notify this device about overdue chores</span>
      </div>
      {checked && (
        <button
          onClick={async () => {
            if (subscribed) {
              await unsubscribeFromPush()
              setSubscribed(false)
            } else {
              await subscribeToPush(currentMember.id)
              setSubscribed(!!(await getCurrentPushSubscription()))
            }
          }}
          className={`rounded-full px-3 py-1 text-xs font-medium ${
            subscribed ? 'bg-slate-100 dark:bg-slate-800' : 'bg-indigo-600 text-white'
          }`}
        >
          {subscribed ? 'Turn off' : 'Enable'}
        </button>
      )}
    </div>
  )
}

function ChangePassword() {
  const { changePassword } = useApp()
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [localError, setLocalError] = useState('')
  const [done, setDone] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setLocalError('')
    if (password.length < 6) return setLocalError('Password needs to be at least 6 characters.')
    if (password !== confirm) return setLocalError("Passwords don't match.")
    await changePassword(password)
    setDone(true)
    setPassword('')
    setConfirm('')
    setTimeout(() => {
      setOpen(false)
      setDone(false)
    }, 1200)
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="w-full rounded-lg border border-slate-300 py-2 text-sm dark:border-slate-700"
      >
        Change my password
      </button>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
      <p className="text-sm font-medium">Change my password</p>
      <input
        type="password"
        placeholder="New password (6+ characters)"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
      />
      <input
        type="password"
        placeholder="Confirm new password"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
      />
      {localError && <p className="text-sm text-rose-500">{localError}</p>}
      {done && <p className="text-sm text-emerald-600">Password updated.</p>}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="flex-1 rounded-lg border border-slate-300 py-2 text-sm dark:border-slate-700"
        >
          Cancel
        </button>
        <button type="submit" className="flex-1 rounded-lg bg-indigo-600 py-2 text-sm text-white">
          Save
        </button>
      </div>
    </form>
  )
}

// A parent resetting another parent's forgotten password. Kids never appear
// here (their accounts are passwordless), and your own password is changed
// through "Change my password" instead since you're already signed in.
function ResetPasswordModal({ member, onClose }: { member: Member; onClose: () => void }) {
  const { resetMemberPassword } = useApp()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [localError, setLocalError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setLocalError('')
    if (password.length < 6) return setLocalError('Password needs to be at least 6 characters.')
    if (password !== confirm) return setLocalError("Passwords don't match.")
    setBusy(true)
    try {
      await resetMemberPassword(member.id, password)
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center">
      <form
        onSubmit={submit}
        className="w-full max-w-sm space-y-3 rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl dark:bg-slate-900"
      >
        <h3 className="text-lg font-semibold">Reset {member.name}'s password</h3>
        <p className="text-xs text-slate-500">
          They'll sign in with the new password from now on, and any device still signed in with the old one gets
          logged out.
        </p>
        <input
          type="password"
          placeholder="New password (6+ characters)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <input
          type="password"
          placeholder="Confirm new password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        {localError && <p className="text-sm text-rose-500">{localError}</p>}
        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-lg border border-slate-300 py-2 text-sm dark:border-slate-700"
          >
            Cancel
          </button>
          <button type="submit" disabled={busy} className="flex-1 rounded-lg bg-indigo-600 py-2 text-sm text-white disabled:opacity-60">
            {busy ? 'Saving…' : 'Reset password'}
          </button>
        </div>
      </form>
    </div>
  )
}

export function Settings() {
  const { members, currentMember, updateMember, removeMember, logout } = useApp()
  const isParent = currentMember?.role === 'parent'
  const [editing, setEditing] = useState<Member | null>(null)
  const [resetting, setResetting] = useState<Member | null>(null)
  const [form, setForm] = useState<FormState>({ name: '', role: 'child', avatar: AVATAR_OPTIONS[0], color: COLOR_OPTIONS[0] })

  function startEdit(m: Member) {
    setForm({ name: m.name, role: m.role, avatar: m.avatar, color: m.color })
    setEditing(m)
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim() || !editing) return
    updateMember(editing.id, { name: form.name.trim(), role: form.role, avatar: form.avatar, color: form.color })
    setEditing(null)
  }

  return (
    <div className="space-y-4 py-4">
      <h2 className="text-lg font-semibold">Family</h2>

      <p className="text-xs text-slate-500">
        New family members are added from the sign-in screen (log out, then "+ Add a family member") so their login
        gets set up at the same time.
      </p>

      <div className="space-y-2">
        {members.map((m) => {
          const c = colorFor(m.color)
          return (
            <div key={m.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <span className={`flex h-10 w-10 items-center justify-center rounded-full text-xl ${c.bg}`}>{m.avatar}</span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{m.name}</p>
                <p className="text-xs capitalize text-slate-500">
                  {m.role} · {m.points} pts{!m.username ? ' · login not set up yet' : ''}
                </p>
              </div>
              {isParent && (
                <div className="flex gap-1">
                  {m.role === 'parent' && m.username && m.id !== currentMember?.id && (
                    <button
                      onClick={() => setResetting(m)}
                      title={`Reset ${m.name}'s password`}
                      className="rounded-full p-2 text-slate-400 hover:text-indigo-600"
                    >
                      <KeyRound size={16} />
                    </button>
                  )}
                  <button onClick={() => startEdit(m)} className="rounded-full p-2 text-slate-400 hover:text-indigo-600">
                    <Pencil size={16} />
                  </button>
                  <button
                    onClick={() => removeMember(m.id)}
                    className="rounded-full p-2 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>

      <NotificationToggle />
      <ChangePassword />

      <button
        onClick={() => logout()}
        className="w-full rounded-lg border border-slate-300 py-2 text-sm dark:border-slate-700"
      >
        Log out
      </button>

      {resetting && <ResetPasswordModal member={resetting} onClose={() => setResetting(null)} />}

      {editing && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center">
          <form
            onSubmit={submit}
            className="w-full max-w-sm space-y-3 rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl dark:bg-slate-900"
          >
            <h3 className="text-lg font-semibold">Edit member</h3>
            <input
              placeholder="Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
            />
            <div className="flex gap-2">
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as 'parent' | 'child' })}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="child">Kid</option>
                <option value="parent">Parent</option>
              </select>
              <select
                value={form.avatar}
                onChange={(e) => setForm({ ...form, avatar: e.target.value })}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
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
