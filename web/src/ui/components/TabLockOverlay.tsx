import { useRef } from 'react'
import { AlertTriangle } from 'lucide-react'
import { useFocusTrap } from '../../hooks/useFocusTrap'
import './TabLockOverlay.css'

interface TabLockOverlayProps {
  onTakeOver: () => void
  onQuit: () => void
}

/**
 * Shown in a second tab while another tab owns the running world. The
 * simulation is paused and autosave disabled underneath, so this tab can never
 * overwrite the other one's progress.
 */
export function TabLockOverlay({ onTakeOver, onQuit }: TabLockOverlayProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  useFocusTrap(containerRef, true)

  return (
    <div className="tab-lock-overlay">
      <div
        className="tab-lock-content"
        ref={containerRef}
        role="alertdialog"
        aria-modal="true"
        aria-label="World open in another tab"
      >
        <div className="tab-lock-icon"><AlertTriangle size={48} strokeWidth={2.5} /></div>
        <h2>This world is open in another tab</h2>
        <p>Only one tab can run a world at a time, so this one is paused to protect your save.</p>
        <div className="tab-lock-actions">
          <button className="btn-massive" onClick={onTakeOver}>Play Here Instead</button>
          <button className="btn-secondary" onClick={onQuit}>Back to Title</button>
        </div>
      </div>
    </div>
  )
}
