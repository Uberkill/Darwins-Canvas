import { useEffect, useState } from 'react'
import { Smartphone } from 'lucide-react'

/** Below this short-side length we treat the device as a phone. */
const PHONE_SHORT_SIDE = 600

export function PortraitLock() {
  const [isPortrait, setIsPortrait] = useState(false)
  const [isPhone, setIsPhone] = useState(true)
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false)
  const [dismissed, setDismissed] = useState(false)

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

  if (!isPortrait || isKeyboardOpen || dismissed) {
    return null
  }

  return (
    <div className="portrait-lock-overlay">
      <div className="portrait-lock-content" role="alertdialog" aria-modal="true" aria-label="Orientation notice">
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
    </div>
  )
}
