import { useEffect, useRef, useState } from 'react'
import { Lock } from 'lucide-react'
import { useRewardsStore } from '../features/rewards/useRewardsStore'
import { UNLOCKABLE_COLORS } from '../features/rewards/rewardsConfig'
import { useUIStore } from '../store/useUIStore'
import './ColorPalette.css'

const PALETTE = [
  { name: 'Brown',     hex: '#4A3B32' },
  { name: 'Pink',      hex: '#FF6B9E' },
  { name: 'Green',     hex: '#00D8A1' },
  { name: 'Yellow',    hex: '#FFC837' },
  { name: 'Blue',      hex: '#36C5F0' },
  { name: 'Purple',    hex: '#8B5CF6' },
  { name: 'Magenta',   hex: '#F472B6' },
  { name: 'White',     hex: '#FFFFFF' },
]

interface ColorPaletteProps {
  selectedColor: string
  onColorChange: (hex: string) => void
  isOpen: boolean
}

export function ColorPalette({ selectedColor, onColorChange, isOpen }: ColorPaletteProps) {
  const unlocks = useRewardsStore((s) => s.unlocks)
  const points = useRewardsStore((s) => s.points)
  const spent = useRewardsStore((s) => s.spent)
  const load = useRewardsStore((s) => s.load)
  const purchase = useRewardsStore((s) => s.purchase)
  const requestConfirm = useUIStore((s) => s.requestConfirm)

  useEffect(() => {
    // The creation panel is always mounted; only touch the rewards DB when it
    // is actually open (also keeps the factory-reset e2e invariant intact).
    if (isOpen) load()
  }, [isOpen, load])

  const balance = points - spent

  // Feedback for taps on colours you cannot afford yet. The chip used to be
  // `disabled`, so on touch (where the title tooltip never shows) a tap did
  // nothing at all and looked broken.
  const [notice, setNotice] = useState<string | null>(null)
  const noticeTimer = useRef<number | null>(null)
  useEffect(() => () => {
    if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current)
  }, [])
  const showNotice = (message: string) => {
    setNotice(message)
    if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => setNotice(null), 3500)
  }

  const handleLocked = (id: string, name: string, cost: number) => {
    if (balance < cost) {
      showNotice(`${name} costs ${cost} RP - you have ${balance}. Earn more by playing!`)
      return
    }
    requestConfirm(`Unlock the ${name} colour for ${cost} RP?`, () => {
      void purchase(id, cost)
    })
  }

  return (
    <div>
      <div className="palette-header">
        <span className="palette-title">Colors</span>
        <span className="palette-points">{balance} RP</span>
      </div>
      <div className="palette-grid">
        {PALETTE.map((color) => (
          <button
            key={color.hex}
            id={`color-swatch-${color.name.toLowerCase()}`}
            className={`color-chip ${selectedColor === color.hex ? 'selected' : ''}`}
            style={{ 
              backgroundColor: color.hex, 
              borderColor: color.hex === '#FFFFFF' ? '#E2DDD5' : 'transparent' 
            }}
            onClick={() => onColorChange(color.hex)}
            aria-label={`Colour: ${color.name}`}
            aria-pressed={selectedColor === color.hex}
          />
        ))}

        {UNLOCKABLE_COLORS.map((color) => {
          const unlocked = unlocks.includes(color.id)
          if (unlocked) {
            return (
              <button
                key={color.id}
                id={`color-swatch-${color.name.toLowerCase()}`}
                className={`color-chip ${selectedColor === color.hex ? 'selected' : ''}`}
                style={{ backgroundColor: color.hex }}
                onClick={() => onColorChange(color.hex)}
                aria-label={`Colour: ${color.name}`}
                aria-pressed={selectedColor === color.hex}
              />
            )
          }
          const affordable = balance >= color.cost
          return (
            <button
              key={color.id}
              className="color-chip locked"
              style={{ backgroundColor: color.hex }}
              onClick={() => handleLocked(color.id, color.name, color.cost)}
              aria-disabled={!affordable}
              aria-label={`Locked colour: ${color.name}, ${color.cost} RP`}
              title={affordable ? `Unlock ${color.name} for ${color.cost} RP` : `${color.name} - needs ${color.cost} RP`}
            >
              <Lock size={14} aria-hidden="true" />
              <span className="color-chip-cost" aria-hidden="true">{color.cost}</span>
            </button>
          )
        })}
      </div>
      {notice && <div className="palette-notice" role="status">{notice}</div>}
    </div>
  )
}
