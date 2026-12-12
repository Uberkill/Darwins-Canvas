import { Map as MapIcon } from 'lucide-react'
import { audio } from '../engine/audioEngine'
// Re-using tutorial-button styles for consistency with the other HUD buttons.
import './TutorialModal.css'
import { useUIStore } from '../store/useUIStore';
import { Tooltip } from './Tooltip';

export function MapButton() {
  const openWorldMap = useUIStore((s) => s.openWorldMap)

  return (
    <Tooltip content="World Map" position="bottom" align="left" variant="god">
      <button
        className="tutorial-button"
        aria-label="Open World Map"
        onClick={() => {
          audio.playUIClick()
          openWorldMap()
        }}
      >
        <MapIcon size={32} />
      </button>
    </Tooltip>
  )
}
