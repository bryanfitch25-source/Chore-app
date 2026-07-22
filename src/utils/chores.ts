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

const REMINDER_LEAD_MS = 30 * 60 * 1000 // remind 30 minutes before the due time

/** Absolute deadline (ms since epoch) for a chore due on dateStr, or null if it has no due time. */
export function dueAtFor(chore: Chore, dateStr: string): number | null {
  if (!chore.dueTime) return null
  const [h, m] = chore.dueTime.split(':').map(Number)
  const d = new Date(`${dateStr}T00:00:00`)
  d.setHours(h, m, 0, 0)
  return d.getTime()
}

/** The reminder (30 min before) and due/overdue timestamps for a chore's occurrence on dateStr. */
export function notificationWindowsFor(
  chore: Chore,
  dateStr: string,
): { reminderAt: number; dueAt: number } | null {
  const dueAt = dueAtFor(chore, dateStr)
  if (dueAt === null) return null
  return { reminderAt: dueAt - REMINDER_LEAD_MS, dueAt }
}

/** Points actually awarded for completing a chore at completedAt, applying the late penalty (floored at 0). */
export function awardedPoints(chore: Chore, completedAt: number, dateStr: string): number {
  const dueAt = dueAtFor(chore, dateStr)
  if (dueAt === null || completedAt <= dueAt || !chore.penaltyAmount || !chore.penaltyUnit) {
    return chore.points
  }
  const lateMs = completedAt - dueAt
  const unitMs = chore.penaltyUnit === 'hour' ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000
  const unitsLate = Math.ceil(lateMs / unitMs)
  const penalty = unitsLate * chore.penaltyAmount
  return Math.max(0, chore.points - penalty)
}

// The first snooze on a given overdue alert is free; each one after that
// costs progressively more, discouraging endless nagging-delaying.
export const SNOOZE_FEE_INCREMENT = 1

/** Point cost of using Snooze for the Nth time (1-indexed) on the same alert. */
export function snoozeFee(snoozeNumber: number): number {
  return snoozeNumber <= 1 ? 0 : (snoozeNumber - 1) * SNOOZE_FEE_INCREMENT
}
