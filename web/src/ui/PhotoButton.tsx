import { Camera } from 'lucide-react'
import { audio } from '../engine/audioEngine'
// Re-using tutorial-button styles for consistency with the other HUD buttons.
import './TutorialModal.css'
import { useUIStore } from '../store/useUIStore'
import { Tooltip } from './Tooltip'

export function PhotoButton() {
  const openPhotoMode = useUIStore((s) => s.openPhotoMode)

  return (
    <Tooltip content="Photo Mode" position="bottom" align="left" variant="god">
      <button
        className="tutorial-button"
        aria-label="Open Photo Mode"
        onClick={() => {
          audio.playUIClick()
          openPhotoMode()
        }}
      >
        <Camera size={32} />
      </button>
    </Tooltip>
  )
}
