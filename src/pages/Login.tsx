import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { randomInternalPassword, randomInternalUsername } from '../lib/firebase'
import { colorFor, COLOR_OPTIONS } from '../utils/colors'
import type { Member } from '../types'

const AVATAR_OPTIONS = ['🧑', '👦', '👧', '👩', '🧔', '👨', '🧓', '🐶', '🐱', '🦸']

export function Login() {
  const { members, authReady, login, loginAsChild, claimMember, createMemberWithLogin, error, clearError } = useApp()
  const navigate = useNavigate()

  const [signingInAs, setSigningInAs] = useState<Member | null>(null)
  const [claiming, setClaiming] = useState<Member | null>(null)
  const [adding, setAdding] = useState(false)
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null)

  if (!authReady) {
    return <div className="pt-24 text-center text-slate-400">Loading…</div>
  }

  async function handleLogin(username: string, password: string) {
    await login(username, password)
    navigate('/')
  }

  async function handleClaim(memberId: string, username: string, password: string) {
    await claimMember(memberId, username, password)
    navigate('/')
  }

  async function handleCreate(
    data: { name: string; role: 'parent' | 'child'; avatar: string; color: string },
    username: string,
    password: string,
  ) {
    await createMemberWithLogin(data, username, password)
    navigate('/')
  }

  /** Kids skip passwords entirely — tap once to either set up or sign into their account. */
  async function handleTapChild(m: Member) {
    setBusyMemberId(m.id)
    try {
      if (m.username) {
        await loginAsChild(m.id)
      } else {
        await claimMember(m.id, randomInternalUsername(), randomInternalPassword())
      }
      navigate('/')
    } finally {
      setBusyMemberId(null)
    }
  }

  function handleTapMember(m: Member) {
    if (m.role === 'child') {
      handleTapChild(m)
    } else if (m.username) {
      setSigningInAs(m)
    } else {
      setClaiming(m)
    }
  }

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-8 px-6 py-12">
      <div className="text-center">
        <h1 className="text-2xl font-bold">🏡 Family Chores</h1>
        <p className="text-slate-500">Who's signing in?</p>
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
          const busy = busyMemberId === m.id
          return (
            <button
              key={m.id}
              disabled={busy}
              onClick={() => handleTapMember(m)}
              className={`flex flex-col items-center gap-2 rounded-2xl border border-slate-200 p-4 shadow-sm disabled:opacity-60 dark:border-slate-800 ${c.bg}`}
            >
              <span className="text-4xl">{m.avatar}</span>
              <span className={`font-semibold ${c.text}`}>{m.name}</span>
              <span className="text-xs text-slate-500">
                {busy ? 'One sec…' : m.role === 'child' || m.username ? `${m.points} pts` : 'Set up login'}
              </span>
            </button>
          )
        })}
      </div>

      {!adding && (
        <button onClick={() => setAdding(true)} className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
          + Add a family member
        </button>
      )}

      {signingInAs && (
        <PasswordPrompt
          title={`Sign in as ${signingInAs.name}`}
          submitLabel="Sign in"
          onCancel={() => setSigningInAs(null)}
          onSubmit={(password) => handleLogin(signingInAs.username!, password)}
        />
      )}

      {claiming && (
        <ClaimForm member={claiming} onCancel={() => setClaiming(null)} onSubmit={handleClaim} />
      )}

      {adding && <AddMemberForm onCancel={() => setAdding(false)} onSubmit={handleCreate} />}
    </div>
  )
}

function PasswordPrompt({
  title,
  submitLabel,
  onCancel,
  onSubmit,
}: {
  title: string
  submitLabel: string
  onCancel: () => void
  onSubmit: (password: string) => Promise<void>
}) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await onSubmit(password)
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
        <h3 className="text-lg font-semibold">{title}</h3>
        <input
          autoFocus
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
        />
        <div className="flex gap-2 pt-2">
          <button type="button" onClick={onCancel} className="flex-1 rounded-lg border border-slate-300 py-2 text-sm dark:border-slate-700">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="flex-1 rounded-lg bg-indigo-600 py-2 text-sm text-white disabled:opacity-50">
            {busy ? '…' : submitLabel}
          </button>
        </div>
      </form>
    </div>
  )
}

// Parents (and only parents) set up a real username + password here — kids skip this
// entirely, see handleTapChild in Login().
function ClaimForm({
  member,
  onCancel,
  onSubmit,
}: {
  member: Member
  onCancel: () => void
  onSubmit: (memberId: string, username: string, password: string) => Promise<void>
}) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [localError, setLocalError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setLocalError('')
    if (!username.trim()) return setLocalError('Pick a username.')
    if (password.length < 6) return setLocalError('Password needs to be at least 6 characters.')
    if (password !== confirm) return setLocalError("Passwords don't match.")
    setBusy(true)
    try {
      await onSubmit(member.id, username, password)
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
        <h3 className="text-lg font-semibold">
          Set up {member.name}'s login {member.avatar}
        </h3>
        <p className="text-xs text-slate-500">
          This account already exists with {member.points} points — this just adds a username and password so{' '}
          {member.name} can sign in from now on.
        </p>
        <input
          autoFocus
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
        />
        <input
          type="password"
          placeholder="Password (6+ characters)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
        />
        <input
          type="password"
          placeholder="Confirm password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
        />
        {localError && <p className="text-sm text-rose-500">{localError}</p>}
        <div className="flex gap-2 pt-2">
          <button type="button" onClick={onCancel} className="flex-1 rounded-lg border border-slate-300 py-2 text-sm dark:border-slate-700">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="flex-1 rounded-lg bg-indigo-600 py-2 text-sm text-white disabled:opacity-50">
            {busy ? '…' : 'Set up login'}
          </button>
        </div>
      </form>
    </div>
  )
}

function AddMemberForm({
  onCancel,
  onSubmit,
}: {
  onCancel: () => void
  onSubmit: (
    data: { name: string; role: 'parent' | 'child'; avatar: string; color: string },
    username: string,
    password: string,
  ) => Promise<void>
}) {
  const [name, setName] = useState('')
  const [role, setRole] = useState<'parent' | 'child'>('child')
  const [avatar, setAvatar] = useState(AVATAR_OPTIONS[0])
  const [color, setColor] = useState<(typeof COLOR_OPTIONS)[number]>(COLOR_OPTIONS[0])
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [localError, setLocalError] = useState('')
  const [busy, setBusy] = useState(false)

  const isChild = role === 'child'

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setLocalError('')
    if (!name.trim()) return setLocalError('Enter a name.')

    let finalUsername = username
    let finalPassword = password
    if (isChild) {
      // Kids never type a username/password — one gets generated internally and they
      // sign in passwordlessly afterward (see loginAsChild).
      finalUsername = randomInternalUsername()
      finalPassword = randomInternalPassword()
    } else {
      if (!username.trim()) return setLocalError('Pick a username.')
      if (password.length < 6) return setLocalError('Password needs to be at least 6 characters.')
      if (password !== confirm) return setLocalError("Passwords don't match.")
    }

    setBusy(true)
    try {
      await onSubmit({ name: name.trim(), role, avatar, color }, finalUsername, finalPassword)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center">
      <form
        onSubmit={submit}
        className="max-h-[90svh] w-full max-w-sm space-y-3 overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl dark:bg-slate-900"
      >
        <h3 className="text-lg font-semibold">Add a family member</h3>
        <input
          autoFocus
          placeholder="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
        />
        <div className="flex gap-2">
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as 'parent' | 'child')}
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="child">Kid</option>
            <option value="parent">Parent</option>
          </select>
          <select
            value={avatar}
            onChange={(e) => setAvatar(e.target.value)}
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
              onClick={() => setColor(c)}
              className={`h-8 w-8 rounded-full ${colorFor(c).solid} ${color === c ? 'ring-2 ring-offset-2' : ''}`}
            />
          ))}
        </div>

        {isChild ? (
          <p className="text-xs text-slate-500">
            Kids sign in by tapping their avatar — no username or password needed.
          </p>
        ) : (
          <>
            <input
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
            />
            <input
              type="password"
              placeholder="Password (6+ characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
            />
            <input
              type="password"
              placeholder="Confirm password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
            />
          </>
        )}

        {localError && <p className="text-sm text-rose-500">{localError}</p>}
        <div className="flex gap-2 pt-2">
          <button type="button" onClick={onCancel} className="flex-1 rounded-lg border border-slate-300 py-2 text-sm dark:border-slate-700">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="flex-1 rounded-lg bg-indigo-600 py-2 text-sm text-white disabled:opacity-50">
            {busy ? '…' : 'Add'}
          </button>
        </div>
      </form>
    </div>
  )
}
