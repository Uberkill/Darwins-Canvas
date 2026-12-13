import { useEffect, useState } from 'react'
import { Camera, X } from 'lucide-react'
import { worldRef } from '../engine/worldRef'
import { useUIStore } from '../store/useUIStore'
import { useEngineStore } from '../store/useEngineStore'
import { useEscapeKey } from '../hooks/useEscapeKey'
import { canvasToBlob, drawPostcard, shareOrDownloadPostcard } from '../utils/postcard'
import { audio } from '../engine/audioEngine'
import './PhotoModeBar.css'

interface Props {
  canvasRef: React.RefObject<HTMLCanvasElement | null>
}

/**
 * PhotoModeBar - frame, caption and capture a clean shot.
 *
 * The HUD is hidden by App while this is mounted. It pauses the simulation on
 * mount and resumes the previous speed on exit, unless the player had already
 * paused before entering. Capture reuses the postcard compositor with the
 * player's caption as the title.
 */
export function PhotoModeBar({ canvasRef }: Props) {
  const closePhotoMode = useUIStore((state) => state.closePhotoMode)
  const activeSaveSlot = useEngineStore((state) => state.activeSaveSlot)
  const pendingMapName = useEngineStore((state) => state.pendingMapName)
  const [caption, setCaption] = useState(
    () => pendingMapName || (activeSaveSlot ? `Ecosystem ${activeSaveSlot.replace('slot_', '')}` : "Darwin's Canvas"),
  )

  useEscapeKey(true, closePhotoMode)

  useEffect(() => {
    const engine = useEngineStore.getState()
    const wasRunning = engine.timeScale > 0
    const resumeAt = engine.timeScale
    engine.setTimeScale(0)
    return () => {
      const current = useEngineStore.getState()
      if (wasRunning && current.timeScale === 0) current.setTimeScale(resumeAt)
    }
  }, [])

  const handleCapture = async () => {
    try {
      const canvas = canvasRef.current
      if (!canvas) return
      const title = caption.trim() || "Darwin's Canvas"
      const photo = drawPostcard(canvas, worldRef.current, title)
      const blob = await canvasToBlob(photo)
      if (!blob) return
      await shareOrDownloadPostcard(blob, 'darwins-canvas-photo.png', "Darwin's Canvas photo")
      audio.playUIPop()
    } catch (error) {
      console.error('Photo capture failed:', error)
    }
  }

  return (
    <div className="photo-mode-bar" role="dialog" aria-label="Photo mode">
      <input
        className="photo-caption"
        aria-label="Photo caption"
        placeholder="Caption"
        maxLength={60}
        value={caption}
        onChange={(event) => setCaption(event.target.value)}
      />
      <button className="photo-btn capture" onClick={handleCapture}>
        <Camera size={18} /> Capture
      </button>
      <button className="photo-btn exit" onClick={closePhotoMode} aria-label="Exit photo mode">
        <X size={18} /> Exit
      </button>
    </div>
  )
}
