import type { Chore, Completion, Member } from '../types'

export function todayStr(d = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function isDueOn(chore: Chore, dateStr: string): boolean {
  const date = new Date(`${dateStr}T00:00:00`)
  switch (chore.frequency.type) {
    case 'daily':
      return true
    case 'weekly':
      return chore.frequency.days.includes(date.getDay())
    case 'once':
      return chore.frequency.date === dateStr
  }
}

export function isCompletedOn(
  chore: Chore,
  memberId: string,
  dateStr: string,
  completions: Completion[],
): Completion | undefined {
  return completions.find(
    (c) => c.choreId === chore.id && c.memberId === memberId && c.date === dateStr,
  )
}

/** Chores due for a member on a given date, "anyone" chores included for every member. */
export function choresForMember(chores: Chore[], memberId: string, dateStr: string): Chore[] {
  return chores.filter(
    (c) => c.active && (c.assignedTo === memberId || c.assignedTo === 'anyone') && isDueOn(c, dateStr),
  )
}

/** Current daily streak (consecutive days ending today/yesterday) of fully-completed due chores for a member. */
export function currentStreak(chores: Chore[], memberId: string, completions: Completion[]): number {
  let streak = 0
  const cursor = new Date()
  // allow today to still be "in progress" without breaking the streak from previous days
  for (let i = 0; i < 365; i++) {
    const dateStr = todayStr(cursor)
    const due = choresForMember(chores, memberId, dateStr)
    if (due.length === 0) {
      cursor.setDate(cursor.getDate() - 1)
      continue
    }
    const allDone = due.every((c) => isCompletedOn(c, memberId, dateStr, completions))
    if (allDone) {
      streak++
    } else if (dateStr === todayStr()) {
      // today not finished yet, doesn't break streak
    } else {
      break
    }
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

export function pointsEarnedOn(memberId: string, dateStr: string, completions: Completion[]): number {
  return completions
    .filter((c) => c.memberId === memberId && c.date === dateStr && c.approved)
    .reduce((sum, c) => sum + c.pointsAwarded, 0)
}

export function sortLeaderboard(members: Member[]): Member[] {
  return [...members].sort((a, b) => b.points - a.points)
}
