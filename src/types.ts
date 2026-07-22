export type Role = 'parent' | 'child'

export interface Member {
  id: string
  name: string
  role: Role
  avatar: string // emoji
  color: string // tailwind color name, e.g. 'indigo'
  points: number
  createdAt: number
  username?: string | null // set once this person has claimed a real login
  authUid?: string | null // the Firebase Auth user backing their login, once claimed
}

export interface AccountLink {
  id: string // == the Firebase Auth uid
  memberId: string
  createdAt: number
}

export type Frequency =
  | { type: 'daily' }
  | { type: 'weekly'; days: number[] } // 0=Sun .. 6=Sat
  | { type: 'once'; date: string } // yyyy-mm-dd

export type PenaltyUnit = 'hour' | 'day'

export interface Chore {
  id: string
  title: string
  description?: string | null
  points: number
  assignedTo: string // member id, or 'anyone'
  frequency: Frequency
  active: boolean
  requiresApproval: boolean
  createdAt: number
  dueTime?: string | null // HH:mm, 24-hour — deadline on whichever day the chore is due
  penaltyAmount?: number | null // points deducted per penaltyUnit late; unset/0 = no penalty
  penaltyUnit?: PenaltyUnit | null
}

export interface Completion {
  id: string
  choreId: string
  memberId: string
  date: string // yyyy-mm-dd, the due-date this completion satisfies
  completedAt: number
  pointsAwarded: number
  approved: boolean
}

export interface Reward {
  id: string
  title: string
  description?: string | null
  cost: number
  active: boolean
  createdAt: number
}

export interface Redemption {
  id: string
  rewardId: string
  memberId: string
  cost: number
  redeemedAt: number
  approved: boolean
}

export interface PushSubscriptionDoc {
  id: string
  memberId: string
  endpoint: string
  keys: { p256dh: string; auth: string }
  createdAt: number
}
