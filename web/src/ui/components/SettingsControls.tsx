import { useId } from 'react'
import type { ReactNode } from 'react'
import { Volume2 } from 'lucide-react'
import { useSettingsStore } from '../../store/useSettingsStore'

const UI_SCALES = [0.8, 1.0, 1.25, 1.5] as const

/**
 * Volume sliders and the UI scale picker.
 *
 * Shared by the title-screen Settings modal and the in-game pause menu so the
 * two surfaces cannot drift apart. Each instance namespaces its input ids.
 */
export function SettingsControls() {
  const idPrefix = useId()
  const masterVolume = useSettingsStore((s) => s.masterVolume)
  const sfxVolume = useSettingsStore((s) => s.sfxVolume)
  const musicVolume = useSettingsStore((s) => s.musicVolume)
  const uiScale = useSettingsStore((s) => s.uiScale)
  const largeText = useSettingsStore((s) => s.largeText)
  const highContrast = useSettingsStore((s) => s.highContrast)
  const reducedMotion = useSettingsStore((s) => s.reducedMotion)
  const colorBlindSafe = useSettingsStore((s) => s.colorBlindSafe)
  const readAloud = useSettingsStore((s) => s.readAloud)
  const simpleWords = useSettingsStore((s) => s.simpleWords)
  const setSettings = useSettingsStore((s) => s.setSettings)

  const slider = (
    key: 'masterVolume' | 'sfxVolume' | 'musicVolume',
    label: string,
    value: number,
    icon?: ReactNode,
  ) => {
    const id = `${idPrefix}-${key}`
    const percent = Math.round(value * 100)
    return (
      <div className="settings-group">
        <label className="settings-label" htmlFor={id} style={icon ? { display: 'flex', alignItems: 'center', gap: '8px' } : undefined}>
          {icon}
          {label}
        </label>
        <div className="settings-slider-row">
          <input
            id={id}
            type="range"
            min="0" max="1" step="0.05"
            value={value}
            aria-valuetext={`${percent}%`}
            onChange={(e) => setSettings({ [key]: parseFloat(e.target.value) })}
          />
          {/* The slider announces its value to screen readers already; this is
              the visible readout the interface was missing. */}
          <span className="settings-value" aria-hidden="true">{percent}%</span>
        </div>
      </div>
    )
  }

  return (
    <>
      {slider('masterVolume', 'Master Volume', masterVolume, <Volume2 size={20} />)}
      {slider('sfxVolume', 'SFX Volume', sfxVolume)}
      {slider('musicVolume', 'Music Volume', musicVolume)}

      <div className="pause-section-title">UI Scale</div>

      <div className="scale-buttons">
        {UI_SCALES.map((scale) => (
          <button
            key={scale}
            className={`scale-btn ${uiScale === scale ? 'active' : ''}`}
            data-scale={scale}
            onClick={() => setSettings({ uiScale: scale })}
            aria-pressed={uiScale === scale}
          >
            {scale}x
          </button>
        ))}
      </div>

      <div className="pause-section-title">Accessibility</div>

      <div className="scale-buttons">
        <button
          className={`scale-btn ${largeText ? 'active' : ''}`}
          onClick={() => setSettings({ largeText: !largeText })}
          aria-pressed={largeText}
        >
          Large Text
        </button>
        <button
          className={`scale-btn ${highContrast ? 'active' : ''}`}
          onClick={() => setSettings({ highContrast: !highContrast })}
          aria-pressed={highContrast}
        >
          High Contrast
        </button>
        <button
          className={`scale-btn ${reducedMotion ? 'active' : ''}`}
          onClick={() => setSettings({ reducedMotion: !reducedMotion })}
          aria-pressed={reducedMotion}
        >
          Reduced Motion
        </button>
        <button
          className={`scale-btn ${colorBlindSafe ? 'active' : ''}`}
          onClick={() => setSettings({ colorBlindSafe: !colorBlindSafe })}
          aria-pressed={colorBlindSafe}
        >
          Colour-Blind Safe
        </button>
        <button
          className={`scale-btn ${readAloud ? 'active' : ''}`}
          onClick={() => setSettings({ readAloud: !readAloud })}
          aria-pressed={readAloud}
        >
          Read Aloud
        </button>
        <button
          className={`scale-btn ${simpleWords ? 'active' : ''}`}
          onClick={() => setSettings({ simpleWords: !simpleWords })}
          aria-pressed={simpleWords}
        >
          Simple Words
        </button>
      </div>
    </>
  )
}
