import type { Config } from '@netlify/functions'
import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore, type Firestore } from 'firebase-admin/firestore'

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

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

/**
 * Lets a signed-in parent set a new password on another parent's account —
 * the recovery path for "I forgot my password", since usernames here aren't
 * real email addresses so Firebase's own reset-email flow can't work.
 *
 * Two gates, both server-side:
 *  1. The caller must present a valid Firebase ID token that maps (via
 *     accountLinks) to a member whose role is 'parent'.
 *  2. The target must also be a parent with a login. Kid accounts are
 *     passwordless by design, so there's nothing to reset for them.
 *
 * If BOTH parents are locked out, this endpoint can't help (nobody can call
 * it) — that last-resort case is handled manually in the Firebase console,
 * documented in the README.
 */
export default async (req: Request) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const authHeader = req.headers.get('authorization') ?? ''
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice('Bearer '.length) : null
  if (!idToken) return json({ error: 'Not signed in.' }, 401)

  const body = (await req.json().catch(() => null)) as { memberId?: string; newPassword?: string } | null
  const memberId = body?.memberId
  const newPassword = body?.newPassword
  if (!memberId || typeof memberId !== 'string') return json({ error: 'memberId is required' }, 400)
  if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
    return json({ error: 'Password needs to be at least 6 characters.' }, 400)
  }

  const db = initFirebase()
  const auth = getAuth()

  let callerUid: string
  try {
    const decoded = await auth.verifyIdToken(idToken)
    callerUid = decoded.uid
  } catch {
    return json({ error: 'Your sign-in has expired — log in again and retry.' }, 401)
  }

  const linkSnap = await db.collection('accountLinks').doc(callerUid).get()
  const callerMemberId = linkSnap.data()?.memberId as string | undefined
  if (!callerMemberId) return json({ error: 'Your account is not linked to a family member.' }, 403)

  const callerSnap = await db.collection('members').doc(callerMemberId).get()
  if (callerSnap.data()?.role !== 'parent') {
    return json({ error: 'Only parents can reset passwords.' }, 403)
  }

  const targetSnap = await db.collection('members').doc(memberId).get()
  if (!targetSnap.exists) return json({ error: 'No such family member' }, 404)
  const target = targetSnap.data()!
  if (target.role !== 'parent') {
    return json({ error: "Kid accounts don't use passwords — nothing to reset." }, 400)
  }
  if (!target.authUid) {
    return json({ error: 'That account has no login set up yet.' }, 400)
  }

  await auth.updateUser(target.authUid, { password: newPassword })
  // Kick any devices still signed in with the old credentials, in case this
  // reset is because the account was compromised rather than just forgotten.
  await auth.revokeRefreshTokens(target.authUid)

  return json({ ok: true }, 200)
}

export const config: Config = {
  path: '/api/reset-password',
}
