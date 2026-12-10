/// <reference types="vite-plugin-pwa/client" />
import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { saveGame } from '../../utils/saveSystem'
import { worldRef } from '../../engine/worldRef'
import { useEngineStore } from '../../store/useEngineStore'
import { AlertCircle } from 'lucide-react'
import { UPDATE_AVAILABLE_EVENT } from './CheckForUpdatesButton'
import './UpdatePrompt.css'

export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegistered(r: ServiceWorkerRegistration | undefined) {
      console.log('SW Registered: ' + r)
    },
    onRegisterError(error: Error) {
      console.log('SW registration error', error)
    },
  })

  const [isMinimized, setIsMinimized] = useState(false);
  const [hasWaitingSw, setHasWaitingSw] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateFailed, setUpdateFailed] = useState(false);

  useEffect(() => {
    const onUpdateAvailable = () => {
      setIsMinimized(false);
      setHasWaitingSw(true);
    };
    window.addEventListener(UPDATE_AVAILABLE_EVENT, onUpdateAvailable);
    return () => window.removeEventListener(UPDATE_AVAILABLE_EVENT, onUpdateAvailable);
  }, []);

  const close = () => {
    setIsMinimized(true)
  }

  const handleUpdate = async () => {
    if (isUpdating) return
    setIsUpdating(true)
    setUpdateFailed(false)
    // 1. Force flush the save state
    const activeSlot = useEngineStore.getState().activeSaveSlot
    if (activeSlot) {
      const pendingMapName = useEngineStore.getState().pendingMapName
      try {
        await saveGame(activeSlot, worldRef.current, pendingMapName || "Autosaved Before Update")
      } catch (err) {
        // Do not reload on a failed save: the player would lose everything
        // since the last autosave with no chance to back out.
        console.error("Failed to autosave before update:", err)
        setUpdateFailed(true)
        setIsUpdating(false)
        return
      }
    }
    // 2. Perform the update
    if (needRefresh) {
      updateServiceWorker(true)
      return
    }
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration?.()
      if (reg?.waiting) {
        let reloaded = false
        navigator.serviceWorker.addEventListener('controllerchange', () => {
          if (!reloaded) {
            reloaded = true
            window.location.reload()
          }
        }, { once: true })
        reg.waiting.postMessage({ type: 'SKIP_WAITING' })
        return
      }
    }
    updateServiceWorker(true)
  }

  if (!needRefresh && !hasWaitingSw) return null

  if (isMinimized) {
    return (
      <button 
        className="update-prompt-minimized" 
        onClick={handleUpdate}
        disabled={isUpdating}
        aria-label="Update Available"
      >
        <AlertCircle size={18} />
        {isUpdating ? 'Updating...' : 'Update Ready'}
      </button>
    )
  }

  return (
    <div className="update-prompt-overlay">
      <div className="update-prompt-toast">
        <div className="update-prompt-header">
          <AlertCircle size={24} color="#facc15" />
          <h3>Update Available</h3>
        </div>
        <p>A new version of Darwin's Canvas is ready! Your current ecosystem will be autosaved before reloading.</p>
        {updateFailed && (
          <p className="update-prompt-error" role="alert">
            Could not save your ecosystem, so the update was stopped. Try again or keep playing.
          </p>
        )}
        <div className="update-prompt-actions">
          <button className="btn-secondary" onClick={close} disabled={isUpdating}>Later</button>
          <button className="btn-primary" onClick={handleUpdate} disabled={isUpdating}>
            {isUpdating ? 'Updating...' : 'Update Now'}
          </button>
        </div>
      </div>
    </div>
  )
}
