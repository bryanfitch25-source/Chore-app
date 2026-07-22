import { initializeApp, deleteApp, type FirebaseApp } from 'firebase/app'
import {
  createUserWithEmailAndPassword,
  getAuth,
  signInWithCustomToken,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  type Auth,
} from 'firebase/auth'
import { getFirestore, type Firestore } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

// Firebase throws synchronously if the config is missing/invalid, which would
// otherwise crash the whole app to a blank white screen. Only initialize
// when config looks present; callers must check `isFirebaseConfigured`
// before touching `auth`/`db` (App.tsx gates the whole tree on this).
export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId)

// Definite assignment assertions are safe here because App.tsx never mounts
// anything that reads these unless `isFirebaseConfigured` is true.
let app!: FirebaseApp
let auth!: Auth
let db!: Firestore

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig)
  auth = getAuth(app)
  db = getFirestore(app)
}

export { app, auth, db }

// Usernames aren't real email addresses, but Firebase's email/password
// provider needs something email-shaped. This domain is never actually
// used to send mail — it's just a stable, private namespace for accounts.
const USERNAME_DOMAIN = 'family.chores-app.local'

export function emailForUsername(username: string): string {
  const normalized = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '')
  return `${normalized}@${USERNAME_DOMAIN}`
}

export function signInWithUsername(username: string, password: string) {
  return signInWithEmailAndPassword(auth, emailForUsername(username), password)
}

/**
 * Signs in as a child-role member with no password prompt. Asks a small
 * server function for a custom auth token — that function is the actual
 * security boundary (it refuses to mint tokens for anyone whose role isn't
 * 'child'), so this never becomes a way to bypass a parent's password.
 */
export async function signInAsChild(memberId: string) {
  const res = await fetch('/api/mint-child-token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ memberId }),
  })
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null
    throw new Error(body?.error || 'Could not sign in.')
  }
  const { token } = (await res.json()) as { token: string }
  await signInWithCustomToken(auth, token)
}

/** A real but never-shown password/username for kid accounts — they sign in passwordlessly afterward. */
export function randomInternalPassword(): string {
  return crypto.randomUUID() + crypto.randomUUID()
}
export function randomInternalUsername(): string {
  return `child-${crypto.randomUUID()}`
}

/**
 * Sets a new password on another parent's account — the "I forgot my
 * password" recovery path. The server function verifies the caller's ID
 * token and checks both caller and target are parents; see
 * netlify/functions/reset-password.mts for the actual rules.
 */
export async function resetParentPassword(memberId: string, newPassword: string) {
  if (!auth.currentUser) throw new Error('Not signed in')
  const idToken = await auth.currentUser.getIdToken()
  const res = await fetch('/api/reset-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ memberId, newPassword }),
  })
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null
    throw new Error(body?.error || 'Could not reset the password.')
  }
}

export function signOutCurrent() {
  return signOut(auth)
}

export function changeOwnPassword(newPassword: string) {
  if (!auth.currentUser) return Promise.reject(new Error('Not signed in'))
  return updatePassword(auth.currentUser, newPassword)
}

/**
 * Creates a brand-new login for `username`/`password` without disturbing the
 * currently signed-in user. Firebase's client SDK only supports one active
 * session per app instance, and createUserWithEmailAndPassword immediately
 * signs in as the new user — so account creation runs on a throwaway
 * secondary app instance, then that instance is torn down, leaving the
 * caller's own session untouched.
 */
export async function createLoginForUsername(username: string, password: string): Promise<string> {
  const secondaryApp = initializeApp(firebaseConfig, `secondary-${Date.now()}`)
  try {
    const secondaryAuth = getAuth(secondaryApp)
    const credential = await createUserWithEmailAndPassword(secondaryAuth, emailForUsername(username), password)
    return credential.user.uid
  } finally {
    await deleteApp(secondaryApp)
  }
}

