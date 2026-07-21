import { useState } from 'react'
import { useApp } from '../context/AppContext'
import { PinModal } from '../components/PinModal'
import { Gift, Pencil, Plus, Trash2, Check, X } from 'lucide-react'

export function Rewards() {
  const {
    rewards,
    redemptions,
    members,
    currentMember,
    parentUnlocked,
    addReward,
    updateReward,
    removeReward,
    redeemReward,
    fulfillRedemption,
    cancelRedemption,
  } = useApp()

  const [showPin, setShowPin] = useState(false)
  const [editing, setEditing] = useState<null | 'new' | { id: string; title: string; description: string; cost: number }>(null)

  const isParent = currentMember?.role === 'parent'
  const canManage = isParent && parentUnlocked
  const pending = redemptions.filter((r) => !r.approved)

  function startNew() {
    setEditing('new')
    if (!canManage) setShowPin(true)
  }

  async function submit(e: React.FormEvent, form: { title: string; description: string; cost: number }) {
    e.preventDefault()
    if (!form.title.trim()) return
    if (editing === 'new') {
      await addReward({ title: form.title, description: form.description || undefined, cost: form.cost, active: true })
    } else if (editing) {
      await updateReward(editing.id, { title: form.title, description: form.description || undefined, cost: form.cost })
    }
    setEditing(null)
  }

  return (
    <div className="space-y-4 py-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Rewards Store</h2>
        {isParent && (
          <button onClick={startNew} className="flex items-center gap-1 rounded-full bg-indigo-600 px-3 py-1.5 text-sm text-white">
            <Plus size={16} /> Add
          </button>
        )}
      </div>

      {currentMember && (
        <p className="text-sm text-slate-500">
          {currentMember.avatar} {currentMember.name} has <span className="font-semibold">{currentMember.points} pts</span>
        </p>
      )}

      <div className="grid grid-cols-2 gap-3">
        {rewards.map((reward) => (
          <div key={reward.id} className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Gift size={18} className="text-violet-500" />
              <p className="font-medium">{reward.title}</p>
            </div>
            {reward.description && <p className="text-xs text-slate-500">{reward.description}</p>}
            <p className="text-sm font-semibold text-violet-600 dark:text-violet-400">{reward.cost} pts</p>
            {currentMember && (
              <button
                disabled={currentMember.points < reward.cost}
                onClick={() => redeemReward(reward, currentMember.id)}
                className="rounded-lg bg-violet-600 py-1.5 text-sm text-white disabled:opacity-40"
              >
                Redeem
              </button>
            )}
            {isParent && (
              <div className="flex justify-end gap-1">
                <button
                  onClick={() => {
                    setEditing({ id: reward.id, title: reward.title, description: reward.description ?? '', cost: reward.cost })
                    if (!canManage) setShowPin(true)
                  }}
                  className="rounded-full p-1.5 text-slate-400 hover:text-indigo-600"
                >
                  <Pencil size={14} />
                </button>
                <button
                  onClick={() => (canManage ? removeReward(reward.id) : setShowPin(true))}
                  className="rounded-full p-1.5 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            )}
          </div>
        ))}
        {rewards.length === 0 && <p className="col-span-2 text-sm text-slate-400">No rewards yet.</p>}
      </div>

      {pending.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-violet-200 bg-violet-50 p-3 dark:border-violet-900 dark:bg-violet-950/30">
          <p className="text-sm font-semibold text-violet-700 dark:text-violet-300">Pending redemptions</p>
          {pending.map((r) => {
            const reward = rewards.find((x) => x.id === r.rewardId)
            const member = members.find((m) => m.id === r.memberId)
            if (!reward || !member) return null
            return (
              <div key={r.id} className="flex items-center justify-between text-sm">
                <span>
                  {member.avatar} {member.name} · {reward.title} ({r.cost} pts)
                </span>
                {isParent && (
                  <div className="flex gap-1">
                    <button
                      onClick={() => (canManage ? fulfillRedemption(r) : setShowPin(true))}
                      className="rounded-full bg-emerald-500 p-1.5 text-white"
                    >
                      <Check size={14} />
                    </button>
                    <button
                      onClick={() => (canManage ? cancelRedemption(r) : setShowPin(true))}
                      className="rounded-full bg-rose-500 p-1.5 text-white"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {showPin && <PinModal onClose={() => setShowPin(false)} />}

      {editing && (
        <RewardForm
          initial={editing === 'new' ? undefined : editing}
          onCancel={() => setEditing(null)}
          onSubmit={submit}
        />
      )}
    </div>
  )
}

function RewardForm({
  initial,
  onCancel,
  onSubmit,
}: {
  initial?: { title: string; description: string; cost: number }
  onCancel: () => void
  onSubmit: (e: React.FormEvent, form: { title: string; description: string; cost: number }) => void
}) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [cost, setCost] = useState(initial?.cost ?? 10)

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center">
      <form
        onSubmit={(e) => onSubmit(e, { title, description, cost })}
        className="w-full max-w-sm space-y-3 rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl dark:bg-slate-900"
      >
        <h3 className="text-lg font-semibold">{initial ? 'Edit reward' : 'New reward'}</h3>
        <input
          placeholder="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white dark:bg-slate-900 px-3 py-2 dark:border-slate-700"
        />
        <textarea
          placeholder="Description (optional)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white dark:bg-slate-900 px-3 py-2 dark:border-slate-700"
        />
        <input
          type="number"
          min={0}
          value={cost}
          onChange={(e) => setCost(Number(e.target.value))}
          className="w-full rounded-lg border border-slate-300 bg-white dark:bg-slate-900 px-3 py-2 dark:border-slate-700"
        />
        <div className="flex gap-2 pt-2">
          <button type="button" onClick={onCancel} className="flex-1 rounded-lg border border-slate-300 py-2 text-sm dark:border-slate-700">
            Cancel
          </button>
          <button type="submit" className="flex-1 rounded-lg bg-indigo-600 py-2 text-sm text-white">
            Save
          </button>
        </div>
      </form>
    </div>
  )
}
