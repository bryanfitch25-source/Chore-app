import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore'
import { onAuthStateChanged, type User } from 'firebase/auth'
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  auth,
  changeOwnPassword,
  createLoginForUsername,
  db,
  resetParentPassword,
  signInAsChild,
  signInWithUsername,
  signOutCurrent,
} from '../lib/firebase'
import { getCurrentPushSubscription, pushSupported, urlBase64ToUint8Array } from '../lib/push'
import type { Chore, Completion, Member, Redemption, Reward } from '../types'
import { awardedPoints, isCompletedOn, snoozeFee, todayStr } from '../utils/chores'

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

interface AppContextValue {
  authReady: boolean
  members: Member[]
  chores: Chore[]
  completions: Completion[]
  rewards: Reward[]
  redemptions: Redemption[]

  currentMember: Member | null
  login: (username: string, password: string) => Promise<void>
  loginAsChild: (memberId: string) => Promise<void>
  logout: () => Promise<void>
  claimMember: (memberId: string, username: string, password: string) => Promise<void>
  createMemberWithLogin: (
    m: Omit<Member, 'id' | 'points' | 'createdAt' | 'username' | 'authUid'>,
    username: string,
    password: string,
  ) => Promise<void>
  changePassword: (newPassword: string) => Promise<void>
  resetMemberPassword: (memberId: string, newPassword: string) => Promise<void>

  error: string | null
  clearError: () => void

  pushAvailable: boolean
  subscribeToPush: (memberId: string) => Promise<void>
  unsubscribeFromPush: () => Promise<void>
  snoozeNotification: (key: string, minutes: number) => Promise<void>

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

function useCollection<T>(
  name: string,
  order: string | undefined,
  enabled: boolean,
  onError: (message: string) => void,
) {
  const [items, setItems] = useState<T[]>([])
  useEffect(() => {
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
  const [authReady, setAuthReady] = useState(false)
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null)
  const [error, setError] = useState<string | null>(null)

  function clearError() {
    setError(null)
  }

  /** Runs a Firestore/Auth mutation and surfaces any failure instead of letting it fail silently. */
  async function run(action: () => Promise<unknown>) {
    try {
      await action()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong saving that.')
    }
  }

  useEffect(() => {
    const unsub = onAuthStateChanged(
      auth,
      (user) => {
        setFirebaseUser(user)
        setAuthReady(true)
      },
      (err) => {
        setAuthReady(true)
        setError(`Sign-in check failed: ${err.message}`)
      },
    )
    return unsub
  }, [])

  // Member profiles are publicly readable (see firestore.rules) so the login
  // screen can show "who are you" before anyone signs in. Every other
  // collection requires a real, signed-in family member.
  const members = useCollection<Member>('members', 'createdAt', true, setError)
  const signedIn = firebaseUser !== null
  const chores = useCollection<Chore>('chores', 'createdAt', signedIn, setError)
  const completions = useCollection<Completion>('completions', undefined, signedIn, setError)
  const rewards = useCollection<Reward>('rewards', 'createdAt', signedIn, setError)
  const redemptions = useCollection<Redemption>('redemptions', undefined, signedIn, setError)

  const currentMember = useMemo(
    () => (firebaseUser ? (members.find((m) => m.authUid === firebaseUser.uid) ?? null) : null),
    [members, firebaseUser],
  )

  async function login(username: string, password: string) {
    await run(() => signInWithUsername(username, password))
  }

  async function loginAsChild(memberId: string) {
    await run(() => signInAsChild(memberId))
  }

  async function logout() {
    await run(() => signOutCurrent())
  }

  /**
   * Creates the login and signs in as them *before* anything else — every Firestore write
   * that follows (accountLinks, the member doc) must be authenticated as this new user, both
   * for the current permissive rules and the eventual role-checked ones (which resolve "who
   * is this" via accountLinks, so it has to exist before the member doc can be updated).
   */
  async function createLoginAndSignIn(username: string, password: string): Promise<string> {
    const uid = await createLoginForUsername(username, password)
    await signInWithUsername(username, password)
    return uid
  }

  function normalizeUsername(username: string) {
    return username.trim().toLowerCase()
  }

  async function claimMember(memberId: string, username: string, password: string) {
    await run(async () => {
      const uid = await createLoginAndSignIn(username, password)
      await setDoc(doc(db, 'accountLinks', uid), { memberId, createdAt: Date.now() })
      await updateDoc(doc(db, 'members', memberId), { username: normalizeUsername(username), authUid: uid })
    })
  }

  async function createMemberWithLogin(
    m: Omit<Member, 'id' | 'points' | 'createdAt' | 'username' | 'authUid'>,
    username: string,
    password: string,
  ) {
    await run(async () => {
      const uid = await createLoginAndSignIn(username, password)
      const ref = await addDoc(collection(db, 'members'), {
        ...m,
        points: 0,
        createdAt: Date.now(),
        username: normalizeUsername(username),
        authUid: uid,
      })
      await setDoc(doc(db, 'accountLinks', uid), { memberId: ref.id, createdAt: Date.now() })
    })
  }

  async function changePassword(newPassword: string) {
    await run(() => changeOwnPassword(newPassword))
  }

  async function resetMemberPassword(memberId: string, newPassword: string) {
    await run(() => resetParentPassword(memberId, newPassword))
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

  async function snoozeNotification(key: string, minutes: number) {
    await run(async () => {
      const ref = doc(db, 'notificationsSent', key)
      const snap = await getDoc(ref)
      const snoozeCount = (snap.exists() ? (snap.data().snoozeCount as number | undefined) : undefined) ?? 0
      const newCount = snoozeCount + 1
      const fee = snoozeFee(newCount)

      await setDoc(ref, { snoozedUntil: Date.now() + minutes * 60000, snoozeCount: newCount }, { merge: true })

      if (fee > 0) {
        // Key format is `${choreId}_${dateStr}_${type}` — choreId never contains an
        // underscore (Firestore auto-IDs are alphanumeric), so this split is safe.
        const choreId = key.split('_')[0]
        const chore = chores.find((c) => c.id === choreId)
        const assignee = chore && chore.assignedTo !== 'anyone' ? members.find((m) => m.id === chore.assignedTo) : undefined
        if (assignee) {
          await updateDoc(doc(db, 'members', assignee.id), { points: Math.max(0, assignee.points - fee) })
        }
      }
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

  const value: AppContextValue = {
    authReady,
    members,
    chores,
    completions,
    rewards,
    redemptions,
    currentMember,
    login,
    loginAsChild,
    logout,
    claimMember,
    createMemberWithLogin,
    changePassword,
    resetMemberPassword,
    error,
    clearError,
    pushAvailable: pushSupported(),
    subscribeToPush,
    unsubscribeFromPush,
    snoozeNotification,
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
