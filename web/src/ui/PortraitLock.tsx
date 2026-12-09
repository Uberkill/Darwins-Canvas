import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Smartphone } from 'lucide-react'
import { useFocusTrap } from '../hooks/useFocusTrap'

/** Below this short-side length we treat the device as a phone. */
const PHONE_SHORT_SIDE = 600

export function PortraitLock() {
  const [isPortrait, setIsPortrait] = useState(false)
  const [isPhone, setIsPhone] = useState(true)
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const contentRef = useRef<HTMLDivElement>(null)

  const isLocked = isPortrait && !isKeyboardOpen && !dismissed
  useFocusTrap(contentRef, isLocked)

  useEffect(() => {
    const handleResize = () => {
      const isVertical = window.innerHeight > window.innerWidth
      const activeTag = document.activeElement?.tagName
      const keyboardLikely = activeTag === 'INPUT' || activeTag === 'TEXTAREA'

      setIsPortrait(isVertical)
      // Tablets are large enough to play in portrait; phones are not.
      setIsPhone(Math.min(window.innerWidth, window.innerHeight) < PHONE_SHORT_SIDE)
      setIsKeyboardOpen(keyboardLikely)
      if (!isVertical) setDismissed(false)
    }

    window.addEventListener('resize', handleResize)

    // Listen for focusout to quickly clear keyboard state
    const handleFocusOut = () => {
      setTimeout(handleResize, 100) // slight delay to allow resize to happen
    }
    window.addEventListener('focusout', handleFocusOut)

    handleResize()

    return () => {
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('focusout', handleFocusOut)
    }
  }, [])

  // The notice is the only thing that should be reachable while it is up.
  // The overlay is portaled to <body>, so the whole app container can be inert.
  useEffect(() => {
    if (!isLocked) return
    const app = document.querySelector('.app-container')
    if (!(app instanceof HTMLElement)) return
    app.inert = true
    return () => { app.inert = false }
  }, [isLocked])

  if (!isLocked) return null

  return createPortal(
    <div className="portrait-lock-overlay">
      <div
        className="portrait-lock-content"
        ref={contentRef}
        role="alertdialog"
        aria-modal="true"
        aria-label="Orientation notice"
        tabIndex={-1}
      >
        <Smartphone size={64} className="rotate-icon" />
        <h2>{isPhone ? 'Please Rotate Your Device' : 'Landscape Recommended'}</h2>
        <p>
          {isPhone
            ? "Darwin's Canvas requires Landscape mode for the best experience."
            : "Darwin's Canvas is designed for landscape, but you can play in portrait."}
        </p>
        {!isPhone && (
          <button
            className="btn-massive"
            style={{ marginTop: '24px' }}
            onClick={() => setDismissed(true)}
          >
            Play Anyway
          </button>
        )}
      </div>
    </div>,
    document.body,
  )
}
