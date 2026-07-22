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
 * Mints a Firebase custom auth token so a child-role member can sign in with
 * no password (tap their avatar, done). Deliberately refuses to do this for
 * anyone whose role isn't 'child' — that's the entire security boundary here,
 * since this endpoint has no other gate. A parent's account always keeps a
 * real password; only kids get the frictionless path, and kid accounts have
 * no elevated Firestore permissions regardless (see firestore.rules).
 */
export default async (req: Request) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const body = (await req.json().catch(() => null)) as { memberId?: string } | null
  const memberId = body?.memberId
  if (!memberId || typeof memberId !== 'string') return json({ error: 'memberId is required' }, 400)

  const db = initFirebase()
  const snap = await db.collection('members').doc(memberId).get()
  if (!snap.exists) return json({ error: 'No such family member' }, 404)

  const member = snap.data()!
  if (member.role !== 'child') {
    return json({ error: 'Only kid accounts can sign in without a password.' }, 403)
  }
  if (!member.authUid) {
    return json({ error: 'This account has no login set up yet.' }, 400)
  }

  const token = await getAuth().createCustomToken(member.authUid)
  return json({ token }, 200)
}

export const config: Config = {
  path: '/api/mint-child-token',
}
