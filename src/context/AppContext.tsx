import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  increment,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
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
import type { Chore, Completion, Member, Redemption, Reward } from '../types'
import { isCompletedOn, todayStr } from '../utils/chores'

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

function useCollection<T>(name: string, order?: string) {
  const [items, setItems] = useState<T[]>([])
  useEffect(() => {
    const q = order ? query(collection(db, name), orderBy(order)) : collection(db, name)
    const unsub = onSnapshot(q, (snap) => {
      setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T))
    })
    return unsub
  }, [name, order])
  return items
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [currentMemberId, setCurrentMemberId] = useState<string | null>(
    () => localStorage.getItem('chore-app:currentMember'),
  )
  const [parentUnlocked, setParentUnlocked] = useState(false)

  useEffect(() => {
    ensureSignedIn().then(() => setReady(true))
  }, [])

  const members = useCollection<Member>('members', 'createdAt')
  const chores = useCollection<Chore>('chores', 'createdAt')
  const completions = useCollection<Completion>('completions')
  const rewards = useCollection<Reward>('rewards', 'createdAt')
  const redemptions = useCollection<Redemption>('redemptions')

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
    await addDoc(collection(db, 'members'), { ...m, points: 0, createdAt: Date.now() })
  }
  async function updateMember(id: string, patch: Partial<Member>) {
    await updateDoc(doc(db, 'members', id), patch)
  }
  async function removeMember(id: string) {
    await deleteDoc(doc(db, 'members', id))
  }

  async function addChore(c: Omit<Chore, 'id' | 'createdAt'>) {
    await addDoc(collection(db, 'chores'), { ...c, createdAt: Date.now() })
  }
  async function updateChore(id: string, patch: Partial<Chore>) {
    await updateDoc(doc(db, 'chores', id), patch)
  }
  async function removeChore(id: string) {
    await deleteDoc(doc(db, 'chores', id))
  }

  async function completeChore(chore: Chore, memberId: string) {
    const dateStr = todayStr()
    if (isCompletedOn(chore, memberId, dateStr, completions)) return
    const approved = !chore.requiresApproval
    await addDoc(collection(db, 'completions'), {
      choreId: chore.id,
      memberId,
      date: dateStr,
      completedAt: Date.now(),
      pointsAwarded: chore.points,
      approved,
    })
    if (approved) {
      await updateDoc(doc(db, 'members', memberId), { points: increment(chore.points) })
    }
  }

  async function undoCompletion(completion: Completion) {
    await deleteDoc(doc(db, 'completions', completion.id))
    if (completion.approved) {
      await updateDoc(doc(db, 'members', completion.memberId), {
        points: increment(-completion.pointsAwarded),
      })
    }
  }

  async function approveCompletion(completion: Completion) {
    if (completion.approved) return
    await updateDoc(doc(db, 'completions', completion.id), { approved: true })
    await updateDoc(doc(db, 'members', completion.memberId), {
      points: increment(completion.pointsAwarded),
    })
  }

  async function addReward(r: Omit<Reward, 'id' | 'createdAt'>) {
    await addDoc(collection(db, 'rewards'), { ...r, createdAt: Date.now() })
  }
  async function updateReward(id: string, patch: Partial<Reward>) {
    await updateDoc(doc(db, 'rewards', id), patch)
  }
  async function removeReward(id: string) {
    await deleteDoc(doc(db, 'rewards', id))
  }

  async function redeemReward(reward: Reward, memberId: string) {
    await addDoc(collection(db, 'redemptions'), {
      rewardId: reward.id,
      memberId,
      cost: reward.cost,
      redeemedAt: Date.now(),
      approved: false,
    })
    await updateDoc(doc(db, 'members', memberId), { points: increment(-reward.cost) })
  }

  async function fulfillRedemption(redemption: Redemption) {
    await updateDoc(doc(db, 'redemptions', redemption.id), { approved: true })
  }

  async function cancelRedemption(redemption: Redemption) {
    await deleteDoc(doc(db, 'redemptions', redemption.id))
    await updateDoc(doc(db, 'members', redemption.memberId), {
      points: increment(redemption.cost),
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
