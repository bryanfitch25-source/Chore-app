# 🏡 Family Chores

A free, installable web app for tracking chores, points, streaks, and
rewards for your family. Built with React, Vite, Tailwind CSS, and Firebase
— everything runs on free tiers, no paid services required.

## Features

- Profile picker for each family member (no passwords needed for kids)
- Daily / weekly / one-off recurring chores, assignable to a person or "anyone"
- Points per chore, optional parent-approval before points are awarded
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
3. In **Site configuration → Environment variables**, add the same
   `VITE_...` variables from your `.env` file.
4. Deploy. You'll get a free `*.netlify.app` URL — bookmark/add-to-home-screen
   it on each family member's phone or tablet for an app-like experience.

## Project structure

```
src/
  lib/firebase.ts       Firebase init + anonymous sign-in
  context/AppContext.tsx Live Firestore data + all read/write actions
  utils/chores.ts        Recurrence, streak, and points calculations
  pages/                 Dashboard, Chores, Rewards, Leaderboard, Settings
  components/            Shared UI (nav layout, chore card, PIN modal)
```

## Tech stack (all free tiers)

- [Vite](https://vite.dev) + React + TypeScript
- [Tailwind CSS v4](https://tailwindcss.com)
- [Firebase](https://firebase.google.com) (Firestore + Anonymous Auth, Spark
  free plan)
- [Netlify](https://netlify.com) free tier for hosting
- [vite-plugin-pwa](https://vite-pwa-org.netlify.app) for installable/offline support
