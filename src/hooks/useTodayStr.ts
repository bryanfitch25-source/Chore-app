import { useEffect, useState } from 'react'
import { todayStr } from '../utils/chores'

/**
 * Like todayStr(), but re-renders automatically at the next local midnight
 * (and keeps rescheduling itself) so a tab left open overnight flips over to
 * the new day's chores on its own, instead of only updating on the next
 * unrelated interaction/refresh.
 */
export function useTodayStr(): string {
  const [today, setToday] = useState(() => todayStr())

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>

    function scheduleNextMidnight() {
      const now = new Date()
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5)
      const msUntilMidnight = nextMidnight.getTime() - now.getTime()
      timeoutId = setTimeout(() => {
        setToday(todayStr())
        scheduleNextMidnight()
      }, msUntilMidnight)
    }

    scheduleNextMidnight()
    return () => clearTimeout(timeoutId)
  }, [])

  return today
}
