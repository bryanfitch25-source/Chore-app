import type { Config } from '@netlify/functions'
import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore, type Firestore } from 'firebase-admin/firestore'
import webpush from 'web-push'

const TZ = process.env.CHORE_TIMEZONE || 'America/New_York'
const REMINDER_LEAD_MS = 30 * 60 * 1000

interface Chore {
  id: string
  title: string
  assignedTo: string
  active: boolean
  dueTime?: string | null
  frequency: { type: 'daily' } | { type: 'weekly'; days: number[] } | { type: 'once'; date: string }
}
interface Member {
  id: string
  name: string
  role: 'parent' | 'child'
}
interface Completion {
  choreId: string
  memberId: string
  date: string
}
interface PushSub {
  id: string
  memberId: string
  endpoint: string
  keys: { p256dh: string; auth: string }
}

function getServiceAccount() {
  const b64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64
  if (!b64) throw new Error('FIREBASE_SERVICE_ACCOUNT_BASE64 is not set')
  return JSON.parse(Buffer.from(b64, 'base64').toString('utf8'))
}

function initFirebase(): Firestore {
  if (getApps().length === 0) {
    initializeApp({ credential: cert(getServiceAccount()) })
  }
  return getFirestore()
}

/** Timezone offset (minutes) in effect for `tz` at the instant `atUtcMs`, DST-aware. */
function tzOffsetMinutes(tz: string, atUtcMs: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(atUtcMs))
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value)
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'))
  return (asUtc - atUtcMs) / 60000
}

/** Converts a wall-clock date+time in `tz` to the corresponding absolute UTC instant. */
function zonedDateTimeToUtcMs(dateStr: string, hhmm: string, tz: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  const [y, mo, d] = dateStr.split('-').map(Number)
  const naiveGuess = Date.UTC(y, mo - 1, d, h, m, 0)
  const offsetMin = tzOffsetMinutes(tz, naiveGuess)
  return naiveGuess - offsetMin * 60000
}

function todayStrInTz(tz: string, atUtcMs: number): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(atUtcMs))
}

function isDueOn(chore: Chore, dateStr: string): boolean {
  switch (chore.frequency.type) {
    case 'daily':
      return true
    case 'weekly':
      return chore.frequency.days.includes(new Date(`${dateStr}T00:00:00Z`).getUTCDay())
    case 'once':
      return chore.frequency.date === dateStr
  }
}

/** Marks a (choreId, date, type) notification as sent; returns false if it was already sent. */
async function markSent(db: Firestore, key: string): Promise<boolean> {
  const ref = db.collection('notificationsSent').doc(key)
  const snap = await ref.get()
  if (snap.exists) return false
  await ref.set({ sentAt: Date.now() })
  return true
}

export default async (req: Request) => {
  const db = initFirebase()
  const nowMs = Date.now()
  const todayStr = todayStrInTz(TZ, nowMs)
  const yesterdayStr = todayStrInTz(TZ, nowMs - 24 * 60 * 60 * 1000)

  const [choresSnap, membersSnap, completionsSnap, subsSnap] = await Promise.all([
    db.collection('chores').where('active', '==', true).get(),
    db.collection('members').get(),
    db.collection('completions').get(),
    db.collection('pushSubscriptions').get(),
  ])

  const chores = choresSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Chore)
  const members = membersSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Member)
  const completions = completionsSnap.docs.map((d) => d.data() as Completion)
  const subscriptions = subsSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as PushSub)
  const parents = members.filter((m) => m.role === 'parent')

  const vapidPublic = process.env.VITE_VAPID_PUBLIC_KEY
  const vapidPrivate = process.env.VAPID_PRIVATE_KEY
  if (!vapidPublic || !vapidPrivate) {
    return new Response('VAPID keys not configured', { status: 200 })
  }
  webpush.setVapidDetails(`mailto:${process.env.VAPID_SUBJECT_EMAIL || 'admin@example.com'}`, vapidPublic, vapidPrivate)

  async function sendTo(memberId: string, title: string, body: string) {
    const subs = subscriptions.filter((s) => s.memberId === memberId)
    await Promise.all(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: sub.keys },
            JSON.stringify({ title, body, url: '/' }),
          )
        } catch (err) {
          const status = (err as { statusCode?: number }).statusCode
          if (status === 404 || status === 410) {
            await db.collection('pushSubscriptions').doc(sub.id).delete()
          }
        }
      }),
    )
  }

  // Check both today's and yesterday's occurrence so a chore that was still overdue right around
  // midnight doesn't miss its alert if this run lands just after the date rolled over.
  for (const dateStr of [yesterdayStr, todayStr]) {
    for (const chore of chores) {
      if (!chore.dueTime || !isDueOn(chore, dateStr)) continue

      const dueAt = zonedDateTimeToUtcMs(dateStr, chore.dueTime, TZ)
      const reminderAt = dueAt - REMINDER_LEAD_MS
      const isAnyone = chore.assignedTo === 'anyone'

      const doneByAssignee =
        !isAnyone && completions.some((c) => c.choreId === chore.id && c.memberId === chore.assignedTo && c.date === dateStr)
      const doneByAnyone = isAnyone && completions.some((c) => c.choreId === chore.id && c.date === dateStr)
      const done = isAnyone ? doneByAnyone : doneByAssignee

      // Reminder 30 min before due — only meaningful when there's a specific person to remind.
      if (!isAnyone && !done && nowMs >= reminderAt && nowMs < dueAt) {
        if (await markSent(db, `${chore.id}_${dateStr}_reminder`)) {
          await sendTo(chore.assignedTo, `${chore.title} is due soon`, `Due by ${chore.dueTime} today.`)
        }
      }

      // Overdue — past due time and still not done.
      if (!done && nowMs >= dueAt) {
        if (await markSent(db, `${chore.id}_${dateStr}_overdue`)) {
          const assignee = members.find((m) => m.id === chore.assignedTo)
          if (!isAnyone) {
            await sendTo(chore.assignedTo, `${chore.title} is overdue`, `This was due by ${chore.dueTime}.`)
          }
          const notifyParents = parents.filter((p) => p.id !== chore.assignedTo)
          await Promise.all(
            notifyParents.map((p) =>
              sendTo(
                p.id,
                `${chore.title} is overdue`,
                isAnyone
                  ? `Nobody has done this yet (due by ${chore.dueTime}).`
                  : `${assignee?.name ?? 'Someone'} hasn't done this yet (due by ${chore.dueTime}).`,
              ),
            ),
          )
        }
      }
    }
  }

  const body = (await req.json().catch(() => null)) as { next_run?: string } | null
  return new Response(`ok, next run ${body?.next_run ?? 'unknown'}`)
}

export const config: Config = {
  schedule: '*/15 * * * *',
}
