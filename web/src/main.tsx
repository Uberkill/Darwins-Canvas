import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './fonts.css'
import './index.css'
import App from './App.tsx'
import { useEngineStore } from './store/useEngineStore'
import { worldRef } from './engine/worldRef'
import { saveGame } from './utils/saveSystem'

// Multi-tab Zombie PWA Defense:
// If another tab triggers the SW to update, this tab will lose access to old JS chunks.
// We must reload to sync with the new SW - but flush the world first, otherwise
// up to a full autosave interval of play is silently lost.
if ('serviceWorker' in navigator) {
  let refreshing = false
  // On the very first install there is no controller yet, so a reload would
  // be pointless; only reload when we were already controlled (a real update).
  const hadController = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshing || !hadController) return
    refreshing = true
    void (async () => {
      try {
        const { activeSaveSlot, pendingMapName } = useEngineStore.getState()
        if (activeSaveSlot) {
          await saveGame(activeSaveSlot, worldRef.current, pendingMapName || 'Autosaved Before Update')
        }
      } catch (err) {
        console.error('Failed to save before update reload:', err)
      }
      window.location.reload()
    })()
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
