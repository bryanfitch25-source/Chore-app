# 🏡 Family Chores

A free, installable web app for tracking chores, points, streaks, and
rewards for your family. Built with React, Vite, Tailwind CSS, and Firebase
— everything runs on free tiers, no paid services required.

## Features

- Real per-person accounts (username + password) — signing in as a specific
  family member is enforced by Firestore's security rules on the server, not
  just a hidden button in the UI
- Daily / weekly / one-off recurring chores, assignable to a person or "anyone"
- Points per chore, optional parent-approval before points are awarded
- Optional due time per chore with an automatic late penalty (points docked
  per hour/day late, floored at 0), set when the chore is created
- Push notifications: a reminder 30 minutes before a chore is due, and an
  overdue alert (to the assignee, plus parents) if it's still not done — with
  a Snooze action right on the notification
- Daily chores reset automatically at local midnight, even in an already-open
  tab
- Rewards store — kids redeem points for rewards, parents fulfill them
- Leaderboard, streaks, and recent-activity history
- Installable as a PWA (works like a native app on phones/tablets), syncs
  live across every device via Firestore
- Dark mode support

## 1. One-time setup

### Install dependencies

```bash
npm install
```

### Create a free Firebase project

1. Go to https://console.firebase.google.com and create a new project (the
   free "Spark" plan is all you need).
2. In **Build → Authentication → Sign-in method**, enable the
   **Email/Password** provider. (Each family member gets a real account —
   kids without an email address still get one under the hood, see "Real
   accounts" below.)
3. In **Build → Firestore Database**, click **Create database** and start in
   **production mode** (the security rules below lock it down).
4. In **Project settings → General**, scroll to "Your apps", click the web
   icon (`</>`) to register a new web app, and copy the `firebaseConfig`
   values.
5. Deploy the security rules — paste the contents of **`firestore.rules.legacy`**
   (not `firestore.rules` yet — see "Real accounts" below for why) into
   **Firestore Database → Rules** in the console and click **Publish**.

### Real accounts & migrating existing data

Each family member signs in with their own username + password instead of
just tapping an avatar. Kids don't need a real email address — usernames get
mapped to a private, non-real email behind the scenes so it still works as a
genuine Firebase account.

**If you already have family members/chores/points in Firestore** (from
before this update), nothing is deleted or reset. Each existing person gets a
one-time "claim your account" step:

1. Keep `firestore.rules.legacy` published in Firebase for now (see step 5
   above) — the stricter rules require every member to already have a login,
   so publishing them too early would lock everyone out.
2. Open the app. Existing members who haven't claimed a login yet show
   "Set up login" instead of a points total — tap them, pick a username and
   password. This attaches the login to their *existing* record, so their
   points and history carry over untouched.
3. Repeat for every family member.
4. Once everyone's claimed, open Firebase console → **Firestore Database →
   Rules**, replace the contents with **`firestore.rules`** (the real,
   role-aware version — not `.legacy`), and click **Publish**. From this
   point on, permissions are enforced by the server, not just hidden buttons.

New family members (added after this point) set up their login at the same
time they're created — there's no separate claim step for them.

**Forgot a password?** The login emails aren't real, so Firebase can't send
a reset email — instead, any signed-in parent can reset the *other* parent's
password from **Settings** (the key icon next to their name). The new
password takes effect immediately and signs that account out everywhere
else. Kid accounts don't have passwords at all, so there's nothing to
forget.

If **both** parents are locked out at the same time, the last resort is to
put one parent back into the "claim your account" state from the Firebase
console (their points and history are untouched by this):

1. **Authentication → Users**: delete that parent's user (the one whose
   email is `their-username@family.chores-app.local`).
2. **Firestore Database → Data**: delete the `accountLinks` document whose
   ID matches the deleted user's UID, then open that parent's document in
   `members` and delete its `username` and `authUid` fields.
3. Reload the app — that parent shows "Set up login" again. Claim it with a
   fresh username and password, then reset the other parent's password from
   Settings as usual.

### Push notifications setup (optional)

Skip this whole section if you don't want reminders/overdue alerts — the
rest of the app works fine without it. If you do want it, it needs a few
extra free pieces since push notifications have to be sent by something
running on a schedule, not by the browser alone:

1. **Generate a VAPID keypair** (identifies your app to the browser's push
   service — this is a local command, not a signup):
   ```bash
   npx web-push generate-vapid-keys
   ```
   You'll get a public and a private key. The public key goes in
   `VITE_VAPID_PUBLIC_KEY`; the private key goes in `VAPID_PRIVATE_KEY` (set
   this one **only** in Netlify's environment variables, never in a
   committed file — it lets whoever holds it send push messages as your app).

2. **Generate a Firebase service account** so the scheduled function can read
   your chores (separate from the app's regular Firebase config): Firebase
   console → gear icon → **Project settings → Service accounts** → **Generate
   new private key**. This downloads a JSON file — keep it private. Note that
   this one env var is *not* only for push: passwordless kid sign-in and the
   parent password-reset feature run through small server functions that need
   it too, so set `FIREBASE_SERVICE_ACCOUNT_BASE64` even if you skip the rest
   of this section. Base64 encode the JSON and put the result in
   `FIREBASE_SERVICE_ACCOUNT_BASE64`:
   ```bash
   base64 -i service-account.json | tr -d '\n'
   ```

3. Set `CHORE_TIMEZONE` to your IANA timezone (e.g. `America/Chicago`) so
   "due by 5pm" means your family's 5pm, not the server's.

4. Set `VAPID_SUBJECT_EMAIL` to any contact email (required by the Web Push
   protocol, never shown to users).

With these set, `netlify/functions/check-chores.mts` runs automatically every
15 minutes on Netlify (configured in the function file itself) and checks for
chores that are due soon or overdue. Each family member enables notifications
per-device from the **Family** tab in the app (**Notify this device about
overdue chores**) — this has to be done once on each phone/tablet/browser
that should get alerts, since notifications are tied to a specific
device+browser, not the family member's profile.

### Configure environment variables

Copy `.env.example` to `.env` and fill in the Firebase config values from
step above:

```bash
cp .env.example .env
```

```
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...

# Optional — only needed if you want push notifications, see above
VITE_VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
VAPID_SUBJECT_EMAIL=...
CHORE_TIMEZONE=...
FIREBASE_SERVICE_ACCOUNT_BASE64=...
```

> While `firestore.rules.legacy` is still published (i.e. before everyone's
> claimed their account, see above), anyone with your app's URL can sign in
> and read/write everything — the same as before this update. Publishing the
> real `firestore.rules` once migration is done is what actually locks
> things down per-person; don't skip that step.

## 2. Run locally

```bash
npm run dev
```

Open the printed local URL. The sign-in screen shows "+ Add a family member"
to create your first login (or, if you're migrating existing data, tap an
existing member's "Set up login" — see "Real accounts" above).

## 3. Deploy for free (Netlify)

1. Push this repo to GitHub (already done if you're reading this from the
   repo).
2. In Netlify, click **Add new site → Import an existing project**, pick
   this repo. Netlify will read `netlify.toml` automatically
   (`npm run build`, publish `dist`).
3. In **Site configuration → Environment variables**, add all the variables
   from your `.env` file (including the push notification ones, if you set
   those up — the scheduled function that sends notifications only runs on
   Netlify, so those variables are only useful there).
4. Deploy. You'll get a free `*.netlify.app` URL — bookmark/add-to-home-screen
   it on each family member's phone or tablet for an app-like experience.

## Project structure

```
src/
  lib/firebase.ts          Firebase init + username/password auth helpers
  lib/push.ts               Web Push subscribe/helpers (client side)
  context/AppContext.tsx    Live Firestore data + all read/write actions
  utils/chores.ts           Recurrence, streak, points, due-time/penalty calculations
  pages/Login.tsx           Sign-in / claim-account / add-member screen
  pages/                    Dashboard, Chores, Rewards, Leaderboard, Settings
  components/               Shared UI (nav layout, chore card)
  sw.ts                     Custom service worker (precaching + push notifications)
netlify/functions/
  check-chores.mts          Scheduled function (every 15 min): sends due-soon/overdue push alerts
firestore.rules             Role-aware rules — publish once migration is complete
firestore.rules.legacy      The original permissive rules — publish during migration
```

## Tech stack (all free tiers)

- [Vite](https://vite.dev) + React + TypeScript
- [Tailwind CSS v4](https://tailwindcss.com)
- [Firebase](https://firebase.google.com) (Firestore + Email/Password Auth, Spark
  free plan)
- [Netlify](https://netlify.com) free tier for hosting, plus a free Scheduled
  Function for push notifications
- [vite-plugin-pwa](https://vite-pwa-org.netlify.app) for installable/offline
  support and the custom push-handling service worker
- [web-push](https://github.com/web-push-libs/web-push) + VAPID for
  notifications, [firebase-admin](https://firebase.google.com/docs/admin/setup)
  for the scheduled function's Firestore access
