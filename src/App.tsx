import { useEffect } from 'react'
import { HashRouter, Route, Routes } from 'react-router-dom'
import { AppProvider, useApp } from './context/AppContext'
import { Layout } from './components/Layout'
import { Login } from './pages/Login'
import { Dashboard } from './pages/Dashboard'
import { Chores } from './pages/Chores'
import { Rewards } from './pages/Rewards'
import { Leaderboard } from './pages/Leaderboard'
import { Settings } from './pages/Settings'
import { SetupNeeded } from './pages/SetupNeeded'
import { isFirebaseConfigured } from './lib/firebase'

const PENDING_SNOOZE_KEY = 'chore-app:pendingSnooze'

/**
 * Handles ?snooze=<key>&minutes=<n> when the app is opened from a notification's Snooze
 * action. The app may not have anyone signed in yet at that moment (e.g. it was fully closed),
 * so the request is stashed and flushed once someone actually logs in.
 */
function useSnoozeFromNotification() {
  const { authReady, currentMember, snoozeNotification } = useApp()

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const key = params.get('snooze')
    if (!key) return
    const minutes = Number(params.get('minutes')) || 30
    localStorage.setItem(PENDING_SNOOZE_KEY, JSON.stringify({ key, minutes }))
    const url = new URL(window.location.href)
    url.searchParams.delete('snooze')
    url.searchParams.delete('minutes')
    window.history.replaceState(null, '', url.toString())
  }, [])

  useEffect(() => {
    if (!authReady || !currentMember) return
    const raw = localStorage.getItem(PENDING_SNOOZE_KEY)
    if (!raw) return
    localStorage.removeItem(PENDING_SNOOZE_KEY)
    try {
      const { key, minutes } = JSON.parse(raw) as { key: string; minutes: number }
      snoozeNotification(key, minutes)
    } catch {
      // malformed/stale — nothing to do
    }
  }, [authReady, currentMember, snoozeNotification])
}

function Gate() {
  const { currentMember } = useApp()
  useSnoozeFromNotification()
  if (!currentMember) return <Login />

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="chores" element={<Chores />} />
        <Route path="rewards" element={<Rewards />} />
        <Route path="leaderboard" element={<Leaderboard />} />
        <Route path="settings" element={<Settings />} />
      </Route>
    </Routes>
  )
}

function App() {
  if (!isFirebaseConfigured) return <SetupNeeded />

  return (
    <AppProvider>
      <HashRouter>
        <Gate />
      </HashRouter>
    </AppProvider>
  )
}

export default App
