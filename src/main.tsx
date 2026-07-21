import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App.tsx'

// Reload automatically the moment a newer deploy's service worker takes
// over, so an already-open tab (or installed PWA) never gets stuck running
// a stale cached bundle after a fix ships.
registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
