import { useMemo, useState } from 'react'
import { useApp } from '../context/AppContext'
import { colorFor } from '../utils/colors'
import { currentStreak, sortLeaderboard } from '../utils/chores'
import { Flame, Trophy } from 'lucide-react'

const MEDALS = ['🥇', '🥈', '🥉']

export function Leaderboard() {
  const { members, chores, completions } = useApp()
  const [range, setRange] = useState<7 | 30>(7)
  const ranked = useMemo(() => sortLeaderboard(members), [members])

  const since = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() - range)
    return d.getTime()
  }, [range])

  function pointsInRange(memberId: string) {
    return completions
      .filter((c) => c.memberId === memberId && c.approved && c.completedAt >= since)
      .reduce((sum, c) => sum + c.pointsAwarded, 0)
  }

  return (
    <div className="space-y-6 py-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Trophy size={20} className="text-amber-500" /> Leaderboard
        </h2>
        <div className="flex gap-1">
          {[7, 30].map((r) => (
            <button
              key={r}
              onClick={() => setRange(r as 7 | 30)}
              className={`rounded-full px-3 py-1 text-sm ${
                range === r ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
              }`}
            >
              {r}d
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        {ranked.map((m, i) => {
          const c = colorFor(m.color)
          return (
            <div
              key={m.id}
              className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800"
            >
              <span className="w-6 text-center text-lg">{MEDALS[i] ?? i + 1}</span>
              <span className={`flex h-10 w-10 items-center justify-center rounded-full text-xl ${c.bg}`}>
                {m.avatar}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{m.name}</p>
                <p className="flex items-center gap-1 text-xs text-slate-500">
                  <Flame size={12} /> {currentStreak(chores, m.id, completions)} day streak
                </p>
              </div>
              <div className="text-right">
                <p className="font-semibold">{pointsInRange(m.id)} pts</p>
                <p className="text-xs text-slate-400">last {range}d</p>
              </div>
            </div>
          )
        })}
      </div>

      <HistorySection />
    </div>
  )
}

function HistorySection() {
  const { members, chores, completions } = useApp()
  const recent = useMemo(
    () =>
      [...completions]
        .filter((c) => c.approved)
        .sort((a, b) => b.completedAt - a.completedAt)
        .slice(0, 20),
    [completions],
  )

  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-slate-500">Recent activity</h3>
      <div className="space-y-1.5">
        {recent.map((c) => {
          const member = members.find((m) => m.id === c.memberId)
          const chore = chores.find((ch) => ch.id === c.choreId)
          if (!member || !chore) return null
          return (
            <div key={c.id} className="flex items-center justify-between text-sm text-slate-600 dark:text-slate-400">
              <span>
                {member.avatar} {member.name} completed <strong>{chore.title}</strong>
              </span>
              <span className="text-xs text-slate-400">
                {new Date(c.completedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
              </span>
            </div>
          )
        })}
        {recent.length === 0 && <p className="text-sm text-slate-400">No activity yet.</p>}
      </div>
    </div>
  )
}
