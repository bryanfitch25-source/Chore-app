# 🏡 Family Chores

A free, installable web app for tracking chores, points, streaks, and
rewards for your family. Built with React, Vite, Tailwind CSS, and Firebase
— everything runs on free tiers, no paid services required.

## Features

- Profile picker for each family member (no passwords needed for kids)
- Daily / weekly / one-off recurring chores, assignable to a person or "anyone"
- Points per chore, optional parent-approval before points are awarded
- Optional due time per chore with an automatic late penalty (points docked
  per hour/day late, floored at 0)
- Push notifications: a reminder 30 minutes before a chore is due, and an
  overdue alert (to the assignee, plus parents) if it's still not done
- Rewards store — kids redeem points for rewards, parents fulfill them
- Leaderboard, streaks, and recent-activity history
- Parent PIN gate for managing chores, rewards, and family members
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
2. In **Build → Authentication → Sign-in method**, enable the **Anonymous**
   provider. (This is how each family member's browser gets identified —
   there are no email/password accounts to manage.)
3. In **Build → Firestore Database**, click **Create database** and start in
   **production mode** (the security rules below lock it down).
4. In **Project settings → General**, scroll to "Your apps", click the web
   icon (`</>`) to register a new web app, and copy the `firebaseConfig`
   values.
5. Deploy the security rules in `firestore.rules` — easiest way is to paste
   the contents of that file into **Firestore Database → Rules** in the
   console and click **Publish**. (Or install the Firebase CLI and run
   `firebase deploy --only firestore:rules`.)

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
   new private key**. This downloads a JSON file — keep it private. Base64
   encode it and put the result in `FIREBASE_SERVICE_ACCOUNT_BASE64`:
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
step above, plus a PIN your kids don't know:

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
VITE_PARENT_PIN=1234

# Optional — only needed if you want push notifications, see above
VITE_VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
VAPID_SUBJECT_EMAIL=...
CHORE_TIMEZONE=...
FIREBASE_SERVICE_ACCOUNT_BASE64=...
```

> The parent PIN only gates the UI (hiding edit/delete buttons from kids) —
> it isn't a real access-control boundary. Since anyone with your app's URL
> can sign in anonymously and read/write data, don't share the link outside
> your family.

## 2. Run locally

```bash
npm run dev
```

Open the printed local URL, add your family members (Mom, Dad, and your
12-year-old), then add some chores and rewards from the parent PIN-gated
screens.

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
  lib/firebase.ts          Firebase init + anonymous sign-in
  lib/push.ts               Web Push subscribe/helpers (client side)
  context/AppContext.tsx    Live Firestore data + all read/write actions
  utils/chores.ts           Recurrence, streak, points, due-time/penalty calculations
  pages/                    Dashboard, Chores, Rewards, Leaderboard, Settings
  components/               Shared UI (nav layout, chore card, PIN modal)
  sw.ts                     Custom service worker (precaching + push notifications)
netlify/functions/
  check-chores.mts          Scheduled function (every 15 min): sends due-soon/overdue push alerts
```

## Tech stack (all free tiers)

- [Vite](https://vite.dev) + React + TypeScript
- [Tailwind CSS v4](https://tailwindcss.com)
- [Firebase](https://firebase.google.com) (Firestore + Anonymous Auth, Spark
  free plan)
- [Netlify](https://netlify.com) free tier for hosting, plus a free Scheduled
  Function for push notifications
- [vite-plugin-pwa](https://vite-pwa-org.netlify.app) for installable/offline
  support and the custom push-handling service worker
- [web-push](https://github.com/web-push-libs/web-push) + VAPID for
  notifications, [firebase-admin](https://firebase.google.com/docs/admin/setup)
  for the scheduled function's Firestore access
