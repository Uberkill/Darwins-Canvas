import { useRef, useState, useEffect, useSyncExternalStore } from 'react'
import './index.css'
import { useGameLoop } from './engine/useGameLoop'
import { worldRef } from './engine/worldRef'
import { audio } from './engine/audioEngine'
import { resetWorld } from './engine/entityManager'
import { resetTimeline } from './engine/timeline'
import { Settings, Save, Check, AlertTriangle } from 'lucide-react'

import { useSettingsStore } from './store/useSettingsStore'
import { useStreakStore } from './features/streaks/useStreakStore'
import { useReadAloud } from './hooks/useReadAloud';
import { useEngineStore } from './store/useEngineStore';
import { AudioController } from './components/AudioController';
import { FAB } from './ui/FAB'
import { CreationPanel } from './ui/CreationPanel'

import { TitleScreen } from './ui/TitleScreen'
import { GodToolbar } from './ui/GodToolbar'
import { CreatureInspector } from './ui/CreatureInspector'
import { StructureInspector } from './ui/StructureInspector'
import { CameraControls } from './ui/CameraControls'
import { TutorialButton } from './ui/TutorialButton'
import { TutorialModal } from './ui/TutorialModal'
import { HoverOverlay } from './ui/HoverOverlay'
import { TimeControls } from './ui/TimeControls'
import { PauseMenuModal } from './ui/PauseMenuModal'
import { OnboardingModal } from './ui/OnboardingModal'
import { useTerrariumInput } from './hooks/useTerrariumInput'
import { useAutosave } from './hooks/useAutosave'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'
import { useSingleTabWriter } from './hooks/useSingleTabWriter'
import { EcosystemBadges } from './ui/EcosystemBadges'
import { useMilestones } from './features/milestones/useMilestones'
import { MilestoneToast } from './features/milestones/MilestoneToast'
import { WorldEventBanner } from './features/events/WorldEventBanner'
import { DirectorPrompt } from './features/director/DirectorPrompt'
import { EvolutionPrompt } from './ui/EvolutionPrompt'
import { BossHUD } from './ui/BossHUD'
import { useScenarioRunner } from './features/scenarios/useScenarioRunner'
import { ScenarioHUD } from './features/scenarios/ScenarioHUD'
import { ScenarioResultModal } from './features/scenarios/ScenarioResultModal'
import { useScenarioStore } from './features/scenarios/useScenarioStore'
import { PortraitLock } from './ui/PortraitLock'
import { StatsPanel } from './ui/StatsPanel'
import { StatsButton } from './ui/StatsButton'
import { MapButton } from './ui/MapButton'
import { WorldMapModal } from './ui/WorldMapModal'
import { useUIStore } from './store/useUIStore';
import { UpdatePrompt } from './ui/components/UpdatePrompt';
import { TabLockOverlay } from './ui/components/TabLockOverlay';
import { CollectionButton } from './features/collection/CollectionButton';
import { CollectionModal } from './features/collection/CollectionModal';
import { ActiveResearchHUD } from './features/tracking/ActiveResearchHUD';
import { GoalChips } from './features/goals/GoalChips';
import { DeathPostMortems } from './features/postmortem/DeathPostMortems';
import { WarBanner } from './features/events/WarBanner';
import { useTrackingStore } from './features/tracking/useTrackingStore';
import { ConfirmModal } from './ui/components/ConfirmModal';
import { PhotoModeBar } from './ui/PhotoModeBar';
import { PhotoButton } from './ui/PhotoButton';
import { TimelineBar } from './ui/TimelineBar';
import { LeadingClanBadge } from './ui/LeadingClanBadge';

/** Subscribe to creature count changes via a polling interval. */
function useCreatureCount(): number {
  return useSyncExternalStore(
    (onStoreChange) => {
      const interval = setInterval(onStoreChange, 500)
      return () => clearInterval(interval)
    },
    () => worldRef.current.creatures.length,
  )
}

function App() {
  const canvasRef     = useRef<HTMLCanvasElement>(null)
  const creatureCount = useCreatureCount()
  const isPanelOpen   = useUIStore((s) => s.isPanelOpen)
  const isPhotoMode   = useUIStore((s) => s.isPhotoMode)
  const isTimelineOpen = useUIStore((s) => s.isTimelineOpen)
  const selectedCreatureId = useUIStore((s) => s.selectedCreatureId)
  const pendingCreature = useEngineStore((s) => s.pendingCreature)
  const uiScale       = useSettingsStore((s) => s.uiScale)
  const largeText     = useSettingsStore((s) => s.largeText)
  const highContrast  = useSettingsStore((s) => s.highContrast)
  const reducedMotion = useSettingsStore((s) => s.reducedMotion)
  const readAloud     = useSettingsStore((s) => s.readAloud)
  useReadAloud(readAloud)
  const saveStatus    = useEngineStore((s) => s.saveStatus)
  
  const [isPlaying, setIsPlaying] = useState(false)
  // One running tab at a time: a second tab is paused and read-only.
  const { blocked: tabBlocked, takeOver } = useSingleTabWriter(isPlaying)
  const { handlePointerMove, handlePointerDown, handlePointerUp, handleWheel } = useTerrariumInput(canvasRef)

  useEffect(() => {
    if (isPlaying) {
      audio.startBGM()
      useStreakStore.getState().recordToday()
    }
  }, [isPlaying])

  // Tracking survives reloads: restore it against the world that just opened,
  // dropping pins whose creatures no longer exist.
  useEffect(() => {
    if (!isPlaying) return
    useTrackingStore.getState().restoreForWorld(new Set(worldRef.current.creatures.map((c) => c.id)))
  }, [isPlaying])

  useEffect(() => {
    const handleQuit = () => {
      setIsPlaying(false)
      useEngineStore.getState().setTimeScale(1.0)
      useScenarioStore.getState().stop()
      resetWorld(worldRef.current)
      resetTimeline()
      useEngineStore.getState().setActiveSaveSlot(null)
      audio.stopBGM()
    }
    
    const handlePointerOver = (e: PointerEvent) => {
      const target = (e.target as HTMLElement).closest('button, .fab, .pill, .tool-btn, .btn-action, .btn-secondary, .btn-massive, .btn-close, .save-slot, [role="button"], .color-chip');
      if (target) {
        audio.playUITick();
      }
    };
    const handleGlobalPointerDown = (e: PointerEvent) => {
      const target = (e.target as HTMLElement).closest('button, .fab, .pill, .tool-btn, .btn-action, .btn-secondary, .btn-massive, .btn-close, .save-slot, [role="button"], .color-chip');
      if (target) {
        audio.playUIPop();
      }
    };

    window.addEventListener('QUIT_TO_TITLE', handleQuit)
    window.addEventListener('pointerover', handlePointerOver)
    window.addEventListener('pointerdown', handleGlobalPointerDown)
    ;(window as Window & { worldRef?: typeof worldRef }).worldRef = worldRef;
    return () => {
      window.removeEventListener('QUIT_TO_TITLE', handleQuit)
      window.removeEventListener('pointerover', handlePointerOver)
      window.removeEventListener('pointerdown', handleGlobalPointerDown)
    }
  }, [])

  useGameLoop(canvasRef, isPlaying)
  // A blocked tab must not autosave over the tab that owns the world.
  useAutosave(isPlaying && !tabBlocked)
  useKeyboardShortcuts(isPlaying)
  useMilestones(isPlaying)
  useScenarioRunner(isPlaying)

  return (
    <div
      className={[
        'app-container',
        largeText ? 'a11y-large-text' : '',
        highContrast ? 'a11y-high-contrast' : '',
        reducedMotion ? 'a11y-reduced-motion' : '',
      ].filter(Boolean).join(' ')}
      role="main"
      style={{ '--ui-scale': uiScale } as React.CSSProperties}
    >
      {/* Title Screen Overlay */}
      {!isPlaying && <TitleScreen onPlay={() => {
        audio.playUIClick()
        setIsPlaying(true)
      }} />}

      <AudioController isPlaying={isPlaying} />

      {/* Full-screen terrarium canvas */}
      <canvas
        ref={canvasRef}
        style={{ display: 'block', position: 'absolute', inset: 0, zIndex: 5, touchAction: 'none' }}
        aria-label="Living terrarium ecosystem"
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onContextMenu={(e) => e.preventDefault()}
        onWheel={handleWheel}
      />

      {/* One level-one heading for the running world (screen readers, axe). */}
      {isPlaying && <h1 className="sr-only">Darwin&apos;s Canvas - living terrarium</h1>}

      {/* Terrarium Overlay UI (hidden in photo mode for a clean shot) */}
      {!isPhotoMode && (
      <div className={`terrarium-overlay ${selectedCreatureId ? 'inspector-open' : ''}`}>
        {isPlaying && <HoverOverlay />}
        {pendingCreature && (
          <div className="toast-notification">
            Click anywhere to drop your creature!
          </div>
        )}
        <div className="header-bar" style={{ pointerEvents: 'none' }}>
          <div style={{ pointerEvents: 'auto', display: 'flex', gap: '8px' }}>
            {isPlaying && <TutorialButton />}
            {isPlaying && <MapButton />}
            {isPlaying && <StatsButton />}
            {isPlaying && <CollectionButton />}
            {isPlaying && <PhotoButton />}
          </div>
          
          {isPlaying && <TimeControls />}

          <EcosystemBadges creatureCount={creatureCount} />
          {isPlaying && <LeadingClanBadge />}
        </div>

        {/* Active Research HUD */}
        {isPlaying && <ActiveResearchHUD />}

        {/* Rotating goals, starting with the guided first session */}
        {isPlaying && <GoalChips />}

        {/* Active expedition objective and clock */}
        {isPlaying && <ScenarioHUD />}

        {/* Telegraphed Acts of God */}
        {isPlaying && <WorldEventBanner />}

        {/* Autosave / persistence status */}
        {saveStatus !== 'idle' && (
          <div
            className={`auto-save-indicator visible ${saveStatus === 'error' ? 'error' : ''}`}
            role={saveStatus === 'error' ? 'alert' : 'status'}
          >
            {saveStatus === 'saving' && <Save size={16} />}
            {saveStatus === 'saved' && <Check size={16} />}
            {saveStatus === 'error' && <AlertTriangle size={16} />}
            <span>
              {saveStatus === 'saving' && 'Saving...'}
              {saveStatus === 'saved' && 'Saved'}
              {saveStatus === 'error' && 'Autosave failed - progress may be lost'}
            </span>
          </div>
        )}

        {/* Top-Right Settings Button */}
        {isPlaying && (
          <button 
            className="settings-btn-top-right"
            onClick={() => {
              audio.playUIClick()
              useUIStore.getState().openPauseMenu()
            }}
            aria-label="Open Settings"
          >
            <Settings size={24} />
          </button>
        )}

        {/* God Toolbar */}
        {isPlaying && !isPanelOpen && <GodToolbar />}

        {/* Empty state hint (shows when terrarium is empty AND game has started) */}

        
        {/* Creature Inspector panel */}
        {isPlaying && !isPanelOpen && <CreatureInspector />}
        {isPlaying && !isPanelOpen && <StructureInspector />}

        {/* Floating action button */}
        {isPlaying && <FAB creatureCount={creatureCount} />}
        
        {/* Camera Controls */}
        {isPlaying && !isPanelOpen && <CameraControls />}
      </div>
      )}

      {/* Clean-view capture bar while the HUD is hidden */}
      {isPhotoMode && <PhotoModeBar canvasRef={canvasRef} />}

      {/* Rewind scrubber over the running world */}
      {isTimelineOpen && <TimelineBar />}

      {/* Creation Lab UI Full-Screen Modal */}
      <CreationPanel />

      {/* Settings / Pause Modal */}
      <PauseMenuModal />

      {/* Tutorial Modal */}
      <TutorialModal />

      {/* Onboarding Modal */}
      <OnboardingModal />

      {/* Mobile Portrait Lock */}
      <PortraitLock />
      <StatsPanel />
      <WorldMapModal />
      <CollectionModal />
      
      {/* PWA Update Prompt */}
      <UpdatePrompt />

      {tabBlocked && (
        <TabLockOverlay
          onTakeOver={takeOver}
          onQuit={() => window.dispatchEvent(new Event('QUIT_TO_TITLE'))}
        />
      )}
      
      {/* Global Confirmation Modal */}
      <ConfirmModal />

      {/* Transient notices: milestone unlocks, post-mortems and Director tips */}
      {!isPhotoMode && (
      <div className="notice-stack">
        <MilestoneToast />
        {isPlaying && <DeathPostMortems />}
        {isPlaying && <WarBanner />}
        <DirectorPrompt isPlaying={isPlaying} />
        <EvolutionPrompt />
        <BossHUD />
      </div>
      )}

      {/* Expedition result */}
      <ScenarioResultModal />
    </div>
  )
}

export default App
