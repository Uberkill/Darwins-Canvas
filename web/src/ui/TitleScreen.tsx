import { useState, useEffect, useRef } from 'react'
import { Settings, X, Power, FileText, HelpCircle } from 'lucide-react'
import { audio } from '../engine/audioEngine'
import { useSaves } from '../hooks/useSaves'
import { DoodleLayer } from './components/DoodleLayer'
import { SettingsModal } from './components/SettingsModal'
import { SaveSlotsModal } from './components/SaveSlotsModal'
import { PatchNotesModal } from './components/PatchNotesModal'
import { WorldSetupModal } from './components/WorldSetupModal'
import { ScenarioPicker } from '../features/scenarios/ScenarioPicker'
import { startScenario } from '../features/scenarios/startScenario'
import type { Scenario } from '../features/scenarios/scenarioTypes'
import { worldRef, updateWorldDimensions, centerCamera, getAutoFitZoom, TERRAIN_CELL_SIZE } from '../engine/worldRef'
import { useEngineStore } from '../store/useEngineStore'
import { useUIStore } from '../store/useUIStore'
import { type MapType } from '../utils/terrainGenerator'
import './PauseMenuModal.css'
import './TitleScreen.css'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { useEscapeKey } from '../hooks/useEscapeKey'

interface TitleScreenProps {
  onPlay: () => void
}

type MenuState = 'ROOT' | 'SLOT_MODAL_NEW' | 'SLOT_MODAL_LOAD' | 'SETTINGS' | 'PATCH_NOTES' | 'WORLD_SETUP' | 'SCENARIOS'

export function TitleScreen({ onPlay }: TitleScreenProps) {
  const [isHiding, setIsHiding] = useState(false)
  const [menuState, setMenuState] = useState<MenuState>('ROOT')
  const [isLoading, setIsLoading] = useState(false)
  const [pendingPlaySlot, setPendingPlaySlot] = useState<{ slotId: string, isNew: boolean } | null>(null)
  
  const requestConfirm = useUIStore(s => s.requestConfirm)
  const { saves, hasSaves, mostRecentSlot, savesLoaded, savesError, executePlay, removeSave } = useSaves();
  const pendingTitleMenu = useEngineStore(s => s.pendingTitleMenu)
  const menuRef = useRef<HTMLDivElement>(null)
  useFocusTrap(menuRef, menuState !== 'ROOT' && menuState !== 'WORLD_SETUP')
  // The world setup modal owns Escape itself (it has generation to cancel).
  useEscapeKey(menuState !== 'ROOT' && menuState !== 'WORLD_SETUP', () => setMenuState('ROOT'))

  // The pause menu can send the player back to a specific title menu.
  useEffect(() => {
    if (!pendingTitleMenu) return
    setMenuState(pendingTitleMenu)
    useEngineStore.getState().setPendingTitleMenu(null)
  }, [pendingTitleMenu])

  useEffect(() => {
    // Attempt to start BGM immediately (may be blocked by browser autoplay policy)
    audio.startBGM()
    
    // Fallback: start BGM on the very first user interaction anywhere on the page
    const handleFirstInteraction = () => {
      audio.startBGM()
      window.removeEventListener('click', handleFirstInteraction)
      window.removeEventListener('keydown', handleFirstInteraction)
      window.removeEventListener('touchstart', handleFirstInteraction)
    }
    window.addEventListener('click', handleFirstInteraction)
    window.addEventListener('keydown', handleFirstInteraction)
    window.addEventListener('touchstart', handleFirstInteraction)
    
    return () => {
      window.removeEventListener('click', handleFirstInteraction)
      window.removeEventListener('keydown', handleFirstInteraction)
      window.removeEventListener('touchstart', handleFirstInteraction)
    }
  }, [])

  const handlePlayRequest = async (slotId: string, isNew: boolean) => {
    if (isNew) {
      const startWorldSetup = () => {
        setPendingPlaySlot({ slotId, isNew })
        setMenuState('WORLD_SETUP')
      }
      if (saves[slotId]) {
        requestConfirm(
          'This slot already contains an ecosystem. Starting a new game will overwrite it. Continue?',
          startWorldSetup
        )
        return
      }
      startWorldSetup()
    } else {
      setIsLoading(true)
      try {
        const loaded = await executePlay(slotId, isNew)
        if (!loaded) {
          requestConfirm(
            'Could not load this ecosystem. The save may be missing or corrupted.',
            () => {}
          )
          return
        }
      } catch (err) {
        console.error('Failed to load ecosystem:', err)
        requestConfirm(
          'Could not load this ecosystem. The save may be corrupted or browser storage is unavailable.',
          () => {}
        )
        return
      } finally {
        setIsLoading(false)
      }
      setIsHiding(true)
      setTimeout(() => {
        onPlay()
      }, 600)
    }
  }

  const handleWorldSetupStart = async (multiplier: number, _mapType: MapType | 'custom', mapName: string) => {
    if (!pendingPlaySlot) return;
    
    useEngineStore.getState().setPendingMapName(mapName);
    worldRef.current.mapSizeMultiplier = multiplier;
    
    // This resizes and recreates a fresh blank terrain buffer
    updateWorldDimensions();
    
    // If the WorldSetupModal generated or painted a terrain, it left it here for us
    const preGen = worldRef.current.scratchpad.preGeneratedTerrain;
    if (preGen) {
      const expectedW = Math.ceil(worldRef.current.worldWidth / TERRAIN_CELL_SIZE);
      const expectedH = Math.ceil(worldRef.current.worldHeight / TERRAIN_CELL_SIZE);
      if (preGen.tw === expectedW && preGen.th === expectedH) {
        worldRef.current.scratchpad.terrain = preGen.data;
        worldRef.current.scratchpad.terrainWidth = preGen.tw;
        worldRef.current.scratchpad.terrainHeight = preGen.th;
        worldRef.current.flags.terrainChanged = true;
      } else {
        // A window resize between generation and start would leave the draft
        // grid out of sync with the world; injecting it would stretch terrain
        // visually while physics sampled a different cell size.
        console.warn('Discarding pre-generated terrain: dimensions no longer match the world.', preGen, { expectedW, expectedH });
      }
      worldRef.current.scratchpad.preGeneratedTerrain = undefined;
    }

    centerCamera();
    const optimalZoom = getAutoFitZoom();
    useUIStore.getState().setTargetZoom(optimalZoom);
    worldRef.current.camera.zoom = optimalZoom;

    setIsLoading(true)
    try {
      await executePlay(pendingPlaySlot.slotId, pendingPlaySlot.isNew)
    } catch (err) {
      console.error('Failed to start ecosystem:', err)
      requestConfirm('Could not start the simulation. Browser storage may be unavailable.', () => {})
      return
    } finally {
      setIsLoading(false)
    }
    setIsHiding(true)
    setMenuState('ROOT')
    setTimeout(() => {
      onPlay()
    }, 600)
  }

  const handleDelete = (e: React.MouseEvent, slotId: string) => {
    e.stopPropagation()
    requestConfirm('Are you sure you want to delete this ecosystem?', () => {
      removeSave(slotId)
    })
  }

  const handleScenarioStart = async (scenario: Scenario) => {
    setIsLoading(true)
    try {
      await startScenario(scenario)
    } catch (err) {
      console.error('Failed to start expedition:', err)
      requestConfirm('Could not start the expedition. Try again.', () => {})
      return
    } finally {
      setIsLoading(false)
    }
    setIsHiding(true)
    setMenuState('ROOT')
    setTimeout(() => {
      onPlay()
    }, 600)
  }

  const handleFrictionlessPlay = () => {
    // Until the slot list has loaded, an occupied slot looks empty and the
    // overwrite confirmation would be skipped - never start before then.
    if (!savesLoaded) return
    // Pick the first empty slot, or slot_1 if all full (unlikely if they have no saves)
    let slotToUse = 'slot_1'
    for (const id of ['slot_1', 'slot_2', 'slot_3']) {
      if (!saves[id]) {
        slotToUse = id
        break
      }
    }
    handlePlayRequest(slotToUse, true)
  }

  const handleContinue = () => {
    if (mostRecentSlot) {
      handlePlayRequest(mostRecentSlot, false)
    }
  }

  const handleQuit = () => {
    // In browser context window.close() usually fails, so fallback to a nice fade out
    setIsHiding(true)
    setTimeout(() => {
      document.body.innerHTML = '<div style="display:flex; height:100vh; width:100vw; align-items:center; justify-content:center; background:#4A3B32; color:white; font-family:Nunito, sans-serif; font-size:3rem; font-weight:900;">Thanks for playing Darwin\'s Canvas!</div>'
    }, 600)
    try {
      window.close()
    } catch {
      // Ignore
    }
  }

  return (
    <div className={`title-screen ${isHiding ? 'hidden' : ''}`}>
      
      <DoodleLayer />

      {isLoading && (
        <div className="loading-overlay" style={{ position: 'absolute', inset: 0, zIndex: 9999, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.8)', color: 'white' }}>
          <div className="lucide-spin" style={{ animation: 'spin 2s linear infinite', marginBottom: '16px' }}><Settings size={48} /></div>
          <h2 style={{ fontFamily: 'var(--font-heading)' }}>Loading Ecosystem...</h2>
        </div>
      )}

      <div className="title-screen-container">
        <div className="title-logo" style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap', justifyContent: 'center' }}>
          Darwin's Canvas
        </div>
        
        {!hasSaves ? (
          <div className="button-stack">
            <button className="btn-massive" onClick={handleFrictionlessPlay} disabled={!savesLoaded}>
              Play
            </button>
            {savesError && (
              <div className="title-saves-warning" role="status">
                Could not read your saved worlds. Starting a new one may overwrite an existing ecosystem.
              </div>
            )}
            <div className="secondary-button-row">
              <button className="btn-secondary" onClick={() => setMenuState('SCENARIOS')}>
                Expeditions
              </button>
            </div>
          </div>
        ) : (
          <div className="button-stack">
            <button className="btn-massive" onClick={handleContinue}>
              Continue
            </button>
            <div className="secondary-button-row">
              <button className="btn-secondary" onClick={() => setMenuState('SLOT_MODAL_NEW')}>
                New Game
              </button>
              <button className="btn-secondary" onClick={() => setMenuState('SLOT_MODAL_LOAD')}>
                Load Game
              </button>
              <button className="btn-secondary" onClick={() => setMenuState('SCENARIOS')}>
                Expeditions
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="bottom-corner-controls">
        <button className="icon-btn-tertiary help-btn" title="Field Guide" aria-label="Open Field Guide" onClick={() => useUIStore.getState().openTutorial()}>
          <HelpCircle size={24} />
        </button>
        <button className="icon-btn-tertiary patch-btn" title="Patch Notes" aria-label="Open Patch Notes" onClick={() => setMenuState('PATCH_NOTES')}>
          <FileText size={24} />
        </button>
        <button className="icon-btn-tertiary settings-btn" title="Settings" aria-label="Open Settings" onClick={() => setMenuState('SETTINGS')}>
          <Settings size={24} />
        </button>
        <button className="icon-btn-tertiary quit-btn" title="Quit" aria-label="Quit" onClick={handleQuit}>
          <Power size={24} />
        </button>
      </div>

      {/* Save Slots / Settings / World Setup Modal */}
      {(menuState !== 'ROOT' && menuState !== 'WORLD_SETUP') && (
        <div className="slots-modal-overlay" role="dialog" aria-modal="true" aria-label="Game menu">
          <div className="slots-modal-panel" ref={menuRef}>
            <button className="slots-modal-close" aria-label="Close Menu" onClick={() => setMenuState('ROOT')}>
              <X size={32} />
            </button>
            
            <div className="slots-modal-scroll">
              {menuState === 'SETTINGS' && (
                <SettingsModal onClose={() => setMenuState('ROOT')} />
              )}

              {menuState === 'PATCH_NOTES' && (
                <PatchNotesModal onClose={() => setMenuState('ROOT')} />
              )}

              {menuState === 'SCENARIOS' && (
                <ScenarioPicker onStart={handleScenarioStart} />
              )}

              {(menuState === 'SLOT_MODAL_NEW' || menuState === 'SLOT_MODAL_LOAD') && (
                <SaveSlotsModal 
                  mode={menuState === 'SLOT_MODAL_NEW' ? 'NEW' : 'LOAD'} 
                  saves={saves} 
                  onPlay={handlePlayRequest} 
                  onDelete={handleDelete} 
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* WorldSetupModal is heavily styled, has its own backdrop */}
      {menuState === 'WORLD_SETUP' && (
        <WorldSetupModal onStart={handleWorldSetupStart} onClose={() => setMenuState('ROOT')} />
      )}
    </div>
  )
}
