import { useMemo, useState } from 'react'
import { useApp } from '../context/AppContext'
import { ChoreCard } from '../components/ChoreCard'
import { PinModal } from '../components/PinModal'
import { choresForMember, currentStreak, isCompletedOn, pointsEarnedOn, todayStr } from '../utils/chores'
import { colorFor } from '../utils/colors'
import { Flame } from 'lucide-react'

export function Dashboard() {
  const { currentMember, members, chores, completions, completeChore, undoCompletion, approveCompletion, parentUnlocked } =
    useApp()
  const [pendingApprovalId, setPendingApprovalId] = useState<string | null>(null)
  const [viewAll, setViewAll] = useState(false)
  const today = todayStr()

  const isParent = currentMember?.role === 'parent'

  const pendingApprovals = useMemo(
    () => completions.filter((c) => !c.approved),
    [completions],
  )

  const membersToShow = isParent && viewAll ? members : currentMember ? [currentMember] : []

  return (
    <div className="space-y-6 py-4">
      {currentMember && (
        <div className="flex items-center justify-between rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 p-4 text-white">
          <div>
            <p className="text-sm opacity-80">Today's points</p>
            <p className="text-2xl font-bold">{pointsEarnedOn(currentMember.id, today, completions)}</p>
          </div>
          <div className="flex items-center gap-1 text-sm">
            <Flame size={18} />
            {currentStreak(chores, currentMember.id, completions)} day streak
          </div>
        </div>
      )}

      {isParent && (
        <div className="flex gap-2">
          <button
            onClick={() => setViewAll(false)}
            className={`rounded-full px-3 py-1 text-sm ${!viewAll ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}
          >
            My chores
          </button>
          <button
            onClick={() => setViewAll(true)}
            className={`rounded-full px-3 py-1 text-sm ${viewAll ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}
          >
            Whole family
          </button>
        </div>
      )}

      {membersToShow.map((member) => {
        const due = choresForMember(chores, member.id, today)
        const c = colorFor(member.color)
        return (
          <div key={member.id} className="space-y-2">
            {membersToShow.length > 1 && (
              <p className={`text-sm font-semibold ${c.text}`}>
                {member.avatar} {member.name}
              </p>
            )}
            {due.length === 0 && <p className="text-sm text-slate-400">No chores due today 🎉</p>}
            {due.map((chore) => (
              <ChoreCard
                key={chore.id}
                chore={chore}
                completion={isCompletedOn(chore, member.id, today, completions)}
                onComplete={() => completeChore(chore, member.id)}
                onUndo={() => {
                  const c = isCompletedOn(chore, member.id, today, completions)
                  if (c) undoCompletion(c)
                }}
              />
            ))}
          </div>
        )
      })}

      {isParent && pendingApprovals.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/30">
          <p className="text-sm font-semibold text-amber-700 dark:text-amber-300">
            Waiting for your approval
          </p>
          {pendingApprovals.map((c) => {
            const chore = chores.find((ch) => ch.id === c.choreId)
            const member = members.find((m) => m.id === c.memberId)
            if (!chore || !member) return null
            return (
              <div key={c.id} className="flex items-center justify-between text-sm">
                <span>
                  {member.avatar} {member.name} · {chore.title} ({c.pointsAwarded} pts)
                </span>
                <button
                  onClick={() => {
                    if (!parentUnlocked) setPendingApprovalId(c.id)
                    else approveCompletion(c)
                  }}
                  className="rounded-full bg-amber-500 px-3 py-1 text-xs font-medium text-white"
                >
                  Approve
                </button>
              </div>
            )
          })}
        </div>
      )}

      {pendingApprovalId && (
        <PinModal
          onClose={() => setPendingApprovalId(null)}
          onSuccess={() => {
            const c = pendingApprovals.find((p) => p.id === pendingApprovalId)
            if (c) approveCompletion(c)
          }}
        />
      )}
    </div>
  )
}
