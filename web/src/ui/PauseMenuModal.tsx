import { useState, useEffect, useRef } from 'react'
import { Play, Save, Settings, LogOut, Check, Volume2 } from 'lucide-react'
import { saveGame } from '../utils/saveSystem'
import { worldRef } from '../engine/worldRef'
import './PauseMenuModal.css'
import { useUIStore } from '../store/useUIStore';
import { useEngineStore } from '../store/useEngineStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useFocusTrap } from '../hooks/useFocusTrap';

export function PauseMenuModal() {
  const isOpen = useUIStore((s) => s.isPauseMenuOpen)
  const close = useUIStore((s) => s.closePauseMenu)
  const activeSaveSlot = useEngineStore((s) => s.activeSaveSlot)
  const pendingMapName = useEngineStore((s) => s.pendingMapName)
  
  const masterVolume = useSettingsStore((s) => s.masterVolume)
  const sfxVolume = useSettingsStore((s) => s.sfxVolume)
  const musicVolume = useSettingsStore((s) => s.musicVolume)
  const uiScale = useSettingsStore((s) => s.uiScale)
  const setSettings = useSettingsStore((s) => s.setSettings)

  const [isSaving, setIsSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [activeTab, setActiveTab] = useState<'main' | 'settings'>('main')
  const containerRef = useRef<HTMLDivElement>(null)
  useFocusTrap(containerRef, isOpen)

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, close])

  if (!isOpen) return null

  const handleManualSave = async () => {
    if (!activeSaveSlot || isSaving) return
    
    setIsSaving(true)
    setSaveSuccess(false)
    setSaveError(false)
    
    try {
      await saveGame(activeSaveSlot, worldRef.current, pendingMapName || `Ecosystem ${activeSaveSlot.replace('slot_', '')}`)
      setSaveSuccess(true)
      setTimeout(() => setSaveSuccess(false), 2000)
    } catch (e) {
      console.error('Manual save failed:', e)
      setSaveError(true)
    } finally {
      setIsSaving(false)
    }
  }

  const handleSaveAndQuit = async () => {
    setSaveError(false)

    if (activeSaveSlot) {
      if (isSaving) return
      setIsSaving(true)
      try {
        await saveGame(activeSaveSlot, worldRef.current, pendingMapName || `Ecosystem ${activeSaveSlot.replace('slot_', '')}`)
      } catch (e) {
        console.error('Save and quit failed:', e)
        setSaveError(true)
        setIsSaving(false)
        return // Never quit on a failed save: that silently loses progress.
      }
      setIsSaving(false)
    }

    window.dispatchEvent(new CustomEvent('QUIT_TO_TITLE'))
    close()
  }

  return (
    <div className="pause-backdrop">
      <div className="pause-modal" ref={containerRef} role="dialog" aria-modal="true" aria-label="Pause menu">
        <div className="pause-header">
          <h2>{activeTab === 'settings' ? 'Settings' : 'Paused'}</h2>
        </div>

        <div className="pause-content">
          {activeTab === 'main' ? (
            <>
              <button className="pause-btn primary" onClick={close}>
                <Play size={24} /> Resume Game
              </button>
              
              <button 
                className="pause-btn" 
                onClick={handleManualSave}
                disabled={isSaving || saveSuccess}
              >
                {saveSuccess ? <Check size={24} color="var(--color-tertiary)" /> : <Save size={24} />}
                {isSaving ? 'Saving...' : saveSuccess ? 'Saved!' : 'Manual Save'}
              </button>

              <div className="pause-section-title">Options</div>
              
              <button className="pause-btn" onClick={() => setActiveTab('settings')}>
                <Settings size={24} /> Audio & UI Scale
              </button>

              <div style={{ height: '8px' }} />

              {saveError && (
                <div role="alert" style={{ color: '#ff4444', fontWeight: 800, fontSize: '0.85rem', textAlign: 'center' }}>
                  Save failed. Your ecosystem is still open - try Manual Save.
                </div>
              )}

              <button 
                className="pause-btn danger" 
                onClick={handleSaveAndQuit}
                disabled={isSaving}
              >
                <LogOut size={24} /> Save & Quit
              </button>
            </>
          ) : (
            <>
              <div className="settings-group">
                <div className="settings-label">
                  <Volume2 size={20} /> Master Volume
                </div>
                <input 
                  type="range" 
                  min="0" max="1" step="0.05" 
                  value={masterVolume} 
                  onChange={(e) => setSettings({ masterVolume: parseFloat(e.target.value) })}
                />
              </div>

              <div className="settings-group">
                <div className="settings-label">SFX Volume</div>
                <input 
                  type="range" 
                  min="0" max="1" step="0.05" 
                  value={sfxVolume} 
                  onChange={(e) => setSettings({ sfxVolume: parseFloat(e.target.value) })}
                />
              </div>

              <div className="settings-group">
                <div className="settings-label">Music Volume</div>
                <input 
                  type="range" 
                  min="0" max="1" step="0.05" 
                  value={musicVolume} 
                  onChange={(e) => setSettings({ musicVolume: parseFloat(e.target.value) })}
                />
              </div>

              <div className="pause-section-title">UI Scale</div>
              
              <div className="scale-buttons">
                {[0.8, 1.0, 1.25, 1.5].map((scale) => (
                  <button 
                    key={scale}
                    className={`scale-btn ${uiScale === scale ? 'active' : ''}`}
                    onClick={() => setSettings({ uiScale: scale })}
                  >
                    {scale}x
                  </button>
                ))}
              </div>

              <div style={{ height: '16px' }} />

              <button className="pause-btn" onClick={() => setActiveTab('main')}>
                <Check size={24} /> Apply & Back
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
