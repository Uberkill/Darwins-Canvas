import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './fonts.css'
import './index.css'
import App from './App.tsx'

// Multi-tab Zombie PWA Defense: 
// If another tab triggers the SW to update, this tab will lose access to old JS chunks.
// We must immediately reload to sync with the new SW.
if ('serviceWorker' in navigator) {
  let refreshing = false
  // On the very first install there is no controller yet, so a reload would
  // be pointless; only reload when we were already controlled (a real update).
  const hadController = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshing || !hadController) return
    refreshing = true
    window.location.reload()
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
