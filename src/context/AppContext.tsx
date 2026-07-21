import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
} from 'firebase/firestore'
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { db, ensureSignedIn } from '../lib/firebase'
import { getCurrentPushSubscription, pushSupported, urlBase64ToUint8Array } from '../lib/push'
import type { Chore, Completion, Member, Redemption, Reward } from '../types'
import { awardedPoints, isCompletedOn, todayStr } from '../utils/chores'

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

interface AppContextValue {
  ready: boolean
  members: Member[]
  chores: Chore[]
  completions: Completion[]
  rewards: Reward[]
  redemptions: Redemption[]

  currentMemberId: string | null
  currentMember: Member | null
  selectMember: (id: string | null) => void

  parentUnlocked: boolean
  unlockParent: (pin: string) => boolean
  lockParent: () => void

  error: string | null
  clearError: () => void

  pushAvailable: boolean
  subscribeToPush: (memberId: string) => Promise<void>
  unsubscribeFromPush: () => Promise<void>

  addMember: (m: Omit<Member, 'id' | 'points' | 'createdAt'>) => Promise<void>
  updateMember: (id: string, patch: Partial<Member>) => Promise<void>
  removeMember: (id: string) => Promise<void>

  addChore: (c: Omit<Chore, 'id' | 'createdAt'>) => Promise<void>
  updateChore: (id: string, patch: Partial<Chore>) => Promise<void>
  removeChore: (id: string) => Promise<void>
  completeChore: (chore: Chore, memberId: string) => Promise<void>
  undoCompletion: (completion: Completion) => Promise<void>
  approveCompletion: (completion: Completion) => Promise<void>

  addReward: (r: Omit<Reward, 'id' | 'createdAt'>) => Promise<void>
  updateReward: (id: string, patch: Partial<Reward>) => Promise<void>
  removeReward: (id: string) => Promise<void>
  redeemReward: (reward: Reward, memberId: string) => Promise<void>
  fulfillRedemption: (redemption: Redemption) => Promise<void>
  cancelRedemption: (redemption: Redemption) => Promise<void>
}

const AppContext = createContext<AppContextValue | null>(null)

const PARENT_PIN = import.meta.env.VITE_PARENT_PIN ?? '1234'

function useCollection<T>(
  name: string,
  order: string | undefined,
  enabled: boolean,
  onError: (message: string) => void,
) {
  const [items, setItems] = useState<T[]>([])
  useEffect(() => {
    // Wait for anonymous sign-in to finish first — starting the listener
    // before there's an authenticated user means the very first read hits
    // the security rules with request.auth == null and gets rejected.
    if (!enabled) return
    const q = order ? query(collection(db, name), orderBy(order)) : collection(db, name)
    const unsub = onSnapshot(q, (snap) => {
      setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T))
    }, (err) => {
      onError(`Couldn't load ${name}: ${err.message}`)
    })
    return unsub
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, order, enabled])
  return items
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [currentMemberId, setCurrentMemberId] = useState<string | null>(
    () => localStorage.getItem('chore-app:currentMember'),
  )
  const [parentUnlocked, setParentUnlocked] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function clearError() {
    setError(null)
  }

  /** Runs a Firestore mutation and surfaces any failure instead of letting it fail silently. */
  async function run(action: () => Promise<unknown>) {
    try {
      await action()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong saving that.')
    }
  }

  useEffect(() => {
    ensureSignedIn()
      .then(() => setReady(true))
      .catch((err) => setError(`Sign-in failed: ${err instanceof Error ? err.message : String(err)}`))
  }, [])

  const members = useCollection<Member>('members', 'createdAt', ready, setError)
  const chores = useCollection<Chore>('chores', 'createdAt', ready, setError)
  const completions = useCollection<Completion>('completions', undefined, ready, setError)
  const rewards = useCollection<Reward>('rewards', 'createdAt', ready, setError)
  const redemptions = useCollection<Redemption>('redemptions', undefined, ready, setError)

  function selectMember(id: string | null) {
    setCurrentMemberId(id)
    setParentUnlocked(false)
    if (id) localStorage.setItem('chore-app:currentMember', id)
    else localStorage.removeItem('chore-app:currentMember')
  }

  function unlockParent(pin: string) {
    const ok = pin === PARENT_PIN
    if (ok) setParentUnlocked(true)
    return ok
  }

  function lockParent() {
    setParentUnlocked(false)
  }

  async function addMember(m: Omit<Member, 'id' | 'points' | 'createdAt'>) {
    await run(() => addDoc(collection(db, 'members'), { ...m, points: 0, createdAt: Date.now() }))
  }
  async function updateMember(id: string, patch: Partial<Member>) {
    await run(() => updateDoc(doc(db, 'members', id), patch))
  }
  async function removeMember(id: string) {
    await run(() => deleteDoc(doc(db, 'members', id)))
  }

  async function addChore(c: Omit<Chore, 'id' | 'createdAt'>) {
    await run(() => addDoc(collection(db, 'chores'), { ...c, createdAt: Date.now() }))
  }
  async function updateChore(id: string, patch: Partial<Chore>) {
    await run(() => updateDoc(doc(db, 'chores', id), patch))
  }
  async function removeChore(id: string) {
    await run(() => deleteDoc(doc(db, 'chores', id)))
  }

  async function completeChore(chore: Chore, memberId: string) {
    const dateStr = todayStr()
    if (isCompletedOn(chore, memberId, dateStr, completions)) return
    const approved = !chore.requiresApproval
    const completedAt = Date.now()
    const pointsAwarded = awardedPoints(chore, completedAt, dateStr)
    await run(async () => {
      await addDoc(collection(db, 'completions'), {
        choreId: chore.id,
        memberId,
        date: dateStr,
        completedAt,
        pointsAwarded,
        approved,
      })
      if (approved) {
        await updateDoc(doc(db, 'members', memberId), { points: increment(pointsAwarded) })
      }
    })
  }

  async function undoCompletion(completion: Completion) {
    await run(async () => {
      await deleteDoc(doc(db, 'completions', completion.id))
      if (completion.approved) {
        await updateDoc(doc(db, 'members', completion.memberId), {
          points: increment(-completion.pointsAwarded),
        })
      }
    })
  }

  async function approveCompletion(completion: Completion) {
    if (completion.approved) return
    await run(async () => {
      await updateDoc(doc(db, 'completions', completion.id), { approved: true })
      await updateDoc(doc(db, 'members', completion.memberId), {
        points: increment(completion.pointsAwarded),
      })
    })
  }

  async function addReward(r: Omit<Reward, 'id' | 'createdAt'>) {
    await run(() => addDoc(collection(db, 'rewards'), { ...r, createdAt: Date.now() }))
  }
  async function updateReward(id: string, patch: Partial<Reward>) {
    await run(() => updateDoc(doc(db, 'rewards', id), patch))
  }
  async function removeReward(id: string) {
    await run(() => deleteDoc(doc(db, 'rewards', id)))
  }

  async function redeemReward(reward: Reward, memberId: string) {
    await run(async () => {
      await addDoc(collection(db, 'redemptions'), {
        rewardId: reward.id,
        memberId,
        cost: reward.cost,
        redeemedAt: Date.now(),
        approved: false,
      })
      await updateDoc(doc(db, 'members', memberId), { points: increment(-reward.cost) })
    })
  }

  async function subscribeToPush(memberId: string) {
    await run(async () => {
      if (!pushSupported()) {
        throw new Error('Push notifications are not supported on this browser/device.')
      }
      if (!VAPID_PUBLIC_KEY) {
        throw new Error('Push notifications are not configured for this deployment yet.')
      }
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') {
        throw new Error('Notification permission was not granted.')
      }
      const registration = await navigator.serviceWorker.ready
      const existing = await registration.pushManager.getSubscription()
      const subscription =
        existing ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as BufferSource,
        }))
      const json = subscription.toJSON()
      await addDoc(collection(db, 'pushSubscriptions'), {
        memberId,
        endpoint: json.endpoint,
        keys: json.keys,
        createdAt: Date.now(),
      })
    })
  }

  async function unsubscribeFromPush() {
    await run(async () => {
      const subscription = await getCurrentPushSubscription()
      if (!subscription) return
      const snap = await getDocs(query(collection(db, 'pushSubscriptions'), where('endpoint', '==', subscription.endpoint)))
      for (const d of snap.docs) {
        await deleteDoc(d.ref)
      }
      await subscription.unsubscribe()
    })
  }

  async function fulfillRedemption(redemption: Redemption) {
    await run(() => updateDoc(doc(db, 'redemptions', redemption.id), { approved: true }))
  }

  async function cancelRedemption(redemption: Redemption) {
    await run(async () => {
      await deleteDoc(doc(db, 'redemptions', redemption.id))
      await updateDoc(doc(db, 'members', redemption.memberId), {
        points: increment(redemption.cost),
      })
    })
  }

  const currentMember = useMemo(
    () => members.find((m) => m.id === currentMemberId) ?? null,
    [members, currentMemberId],
  )

  const value: AppContextValue = {
    ready,
    members,
    chores,
    completions,
    rewards,
    redemptions,
    currentMemberId,
    currentMember,
    selectMember,
    parentUnlocked,
    unlockParent,
    lockParent,
    error,
    clearError,
    pushAvailable: pushSupported(),
    subscribeToPush,
    unsubscribeFromPush,
    addMember,
    updateMember,
    removeMember,
    addChore,
    updateChore,
    removeChore,
    completeChore,
    undoCompletion,
    approveCompletion,
    addReward,
    updateReward,
    removeReward,
    redeemReward,
    fulfillRedemption,
    cancelRedemption,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}
