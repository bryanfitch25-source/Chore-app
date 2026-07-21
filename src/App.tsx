import { HashRouter, Route, Routes } from 'react-router-dom'
import { AppProvider, useApp } from './context/AppContext'
import { Layout } from './components/Layout'
import { ProfileSelect } from './pages/ProfileSelect'
import { Dashboard } from './pages/Dashboard'
import { Chores } from './pages/Chores'
import { Rewards } from './pages/Rewards'
import { Leaderboard } from './pages/Leaderboard'
import { Settings } from './pages/Settings'
import { SetupNeeded } from './pages/SetupNeeded'
import { isFirebaseConfigured } from './lib/firebase'

function Gate() {
  const { currentMember } = useApp()
  if (!currentMember) return <ProfileSelect />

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
