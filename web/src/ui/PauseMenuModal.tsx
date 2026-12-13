import { useState, useEffect, useRef } from 'react'
import { Play, Save, Settings, LogOut, Check, Download, Upload, Camera, BookOpen, Compass, HelpCircle, FlaskConical, Users, Home, History, Sparkles, Microscope, Dna, ClipboardCopy } from 'lucide-react'
import { saveGame, exportSave, importSave, listSaves, SAVE_FILE_EXTENSION } from '../utils/saveSystem'
import { decodeShareCode, encodeShareCode } from '../utils/shareCode'
import type { SaveSlotMetadata } from '../utils/saveSystem'
import { drawPostcard, canvasToBlob, shareOrDownloadPostcard } from '../utils/postcard'
import { worldRef } from '../engine/worldRef'
import './PauseMenuModal.css'
import { JournalPanel } from '../features/journal/JournalPanel'
import { ResearchPanel } from './ResearchPanel'
import { ClanPanel } from '../features/clans/ClanPanel'
import { SettlementPanel } from '../features/settlements/SettlementPanel'
import { ChroniclePanel } from '../features/chronicle/ChroniclePanel'
import { buildChronicle } from '../features/chronicle/chronicle'
import { PowersPanel } from '../features/powers/PowersPanel'
import { ExperimentsPanel } from '../features/experiments/ExperimentsPanel'
import { BreedingPanel } from '../features/breeding/BreedingPanel'
import { useUIStore } from '../store/useUIStore';
import { useEngineStore } from '../store/useEngineStore';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { SettingsControls } from './components/SettingsControls';
import { CheckForUpdatesButton } from './components/CheckForUpdatesButton';

type PauseTab = 'main' | 'settings' | 'journal' | 'research' | 'clans' | 'settlements' | 'chronicle' | 'powers' | 'experiments' | 'breeding'

const TAB_TITLES: Record<PauseTab, string> = {
  main: 'Paused',
  settings: 'Settings',
  journal: 'Field Journal',
  research: 'Research',
  clans: 'Clans',
  settlements: 'Settlements',
  chronicle: 'Chronicle',
  powers: 'Powers',
  experiments: 'Experiments',
  breeding: 'Breeding Lab',
}

export function PauseMenuModal() {
  const isOpen = useUIStore((s) => s.isPauseMenuOpen)
  const close = useUIStore((s) => s.closePauseMenu)
  const requestConfirm = useUIStore((s) => s.requestConfirm)
  const activeSaveSlot = useEngineStore((s) => s.activeSaveSlot)
  const pendingMapName = useEngineStore((s) => s.pendingMapName)
  
  const [isSaving, setIsSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [transferError, setTransferError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<PauseTab>('main')
  const [showSlotPicker, setShowSlotPicker] = useState(false)
  const [showCode, setShowCode] = useState(false)
  const [shareCode, setShareCode] = useState('')
  const [importCode, setImportCode] = useState('')
  const [slotSaves, setSlotSaves] = useState<Record<string, SaveSlotMetadata | null>>({})
  const containerRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  useFocusTrap(containerRef, isOpen)

  useEffect(() => {
    if (!isOpen) {
      setShowSlotPicker(false)
      return
    }
    if (!showSlotPicker) return
    let active = true
    listSaves()
      .then((all) => {
        if (!active) return
        const map: Record<string, SaveSlotMetadata | null> = { slot_1: null, slot_2: null, slot_3: null }
        for (const save of all) {
          if (save.id in map) map[save.id] = save
        }
        setSlotSaves(map)
      })
      .catch((err) => console.error('Failed to list saves', err))
    return () => { active = false }
  }, [isOpen, showSlotPicker])

  useEscapeKey(isOpen, close)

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

  const quitToTitle = () => {
    window.dispatchEvent(new CustomEvent('QUIT_TO_TITLE'))
    close()
  }

  const handleSaveAndQuit = async () => {
    setSaveError(false)

    if (!activeSaveSlot) {
      // An expedition world has nowhere to autosave: quitting would discard
      // the whole run silently. Offer "Save World to a Slot" as the way out.
      requestConfirm('Leave this world? It is not saved to a slot, so this run will be lost.', quitToTitle)
      return
    }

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

    quitToTitle()
  }

  const handleExport = async () => {
    if (!activeSaveSlot || isSaving) return
    setTransferError(null)
    try {
      const blob = await exportSave(activeSaveSlot)
      if (!blob) {
        setTransferError('Nothing to export in this slot.')
        return
      }
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      const safeName = (pendingMapName || 'darwins-canvas')
        .replace(/[^a-z0-9-_]+/gi, '-')
        .replace(/^-+|-+$/g, '')
      link.href = url
      link.download = `${safeName || 'darwins-canvas'}${SAVE_FILE_EXTENSION}`
      document.body.appendChild(link)
      link.click()
      link.remove()
      // Give the browser a tick to start the download before revoking.
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (e) {
      console.error('Export failed:', e)
      setTransferError('Export failed. Try again.')
    }
  }

  const handleCopyCode = async () => {
    if (!activeSaveSlot || isSaving) return
    setTransferError(null)
    try {
      const blob = await exportSave(activeSaveSlot)
      if (!blob) {
        setTransferError('Nothing to export in this slot.')
        return
      }
      const code = await encodeShareCode(await blob.text())
      setShareCode(code)
      try {
        await navigator.clipboard.writeText(code)
      } catch {
        // Clipboard can be denied: the code stays in the field to copy by hand.
      }
    } catch (e) {
      console.error('Share code failed:', e)
      setTransferError('Could not build a share code. Try again.')
    }
  }

  const handleImportCode = async () => {
    if (!activeSaveSlot || !importCode.trim()) return
    setTransferError(null)
    let text: string
    try {
      text = await decodeShareCode(importCode)
    } catch (e) {
      setTransferError(e instanceof Error ? e.message : 'Not a valid share code.')
      return
    }

    requestConfirm(
      'Importing will replace this save slot and close the current ecosystem. Continue?',
      async () => {
        try {
          await importSave(activeSaveSlot, text)
          window.dispatchEvent(new CustomEvent('QUIT_TO_TITLE'))
          close()
        } catch (err) {
          console.error('Import failed:', err)
          setTransferError('That code could not be imported.')
        }
      },
    )
  }

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !activeSaveSlot) return
    setTransferError(null)

    let text: string
    try {
      text = await file.text()
    } catch {
      setTransferError('Could not read that file.')
      return
    }

    requestConfirm(
      'Importing will replace this save slot and close the current ecosystem. Continue?',
      async () => {
        try {
          await importSave(activeSaveSlot, text)
          window.dispatchEvent(new CustomEvent('QUIT_TO_TITLE'))
          close()
        } catch (err) {
          console.error('Import failed:', err)
          setTransferError(err instanceof Error ? err.message : 'Import failed.')
        }
      }
    )
  }

  const handleAdoptSlot = async (slotId: string) => {
    const existing = slotSaves[slotId]
    const persistToSlot = async () => {
      const name = `${pendingMapName || 'Expedition'} (Continued)`
      setIsSaving(true)
      setSaveError(false)
      try {
        await saveGame(slotId, worldRef.current, name)
        useEngineStore.getState().setActiveSaveSlot(slotId)
        useEngineStore.getState().setPendingMapName(name)
        setSaveSuccess(true)
        setShowSlotPicker(false)
        window.setTimeout(() => setSaveSuccess(false), 2000)
      } catch (e) {
        console.error('Failed to save world to slot:', e)
        setSaveError(true)
      } finally {
        setIsSaving(false)
      }
    }

    if (existing) {
      requestConfirm(`Overwrite "${existing.name}" with this world?`, () => { void persistToSlot() })
    } else {
      await persistToSlot()
    }
  }

  const handleOpenFieldGuide = () => {
    useUIStore.getState().openTutorial()
    close()
  }

  const handleBrowseExpeditions = () => {
    const message = activeSaveSlot
      ? 'Leave this terrarium and browse Expeditions? Your latest autosave is kept.'
      : 'Leave this world and browse Expeditions? This run is not saved and will be lost.'
    requestConfirm(message, () => {
      useEngineStore.getState().setPendingTitleMenu('SCENARIOS')
      window.dispatchEvent(new CustomEvent('QUIT_TO_TITLE'))
      close()
    })
  }

  const handlePostcard = async () => {
    try {
      const canvas = document.querySelector<HTMLCanvasElement>('canvas[aria-label="Living terrarium ecosystem"]')
      if (!canvas) return
      const name = pendingMapName || (activeSaveSlot ? `Ecosystem ${activeSaveSlot.replace('slot_', '')}` : "Darwin's Canvas")
      const chapters = buildChronicle(worldRef.current.journal)
      const postcard = drawPostcard(canvas, worldRef.current, name, chapters[chapters.length - 1]?.title)
      const blob = await canvasToBlob(postcard)
      if (!blob) return
      await shareOrDownloadPostcard(blob, 'darwins-canvas-postcard.png', "Darwin's Canvas postcard")
    } catch (e) {
      console.error('Postcard failed:', e)
    }
  }

  return (
    <div className="pause-backdrop">
      <div className="pause-modal" ref={containerRef} role="dialog" aria-modal="true" aria-label="Pause menu">
        <div className="pause-header">
          <h2>{TAB_TITLES[activeTab]}</h2>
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

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  className="pause-btn"
                  style={{ flex: 1 }}
                  onClick={handleExport}
                  disabled={!activeSaveSlot || isSaving}
                >
                  <Download size={20} /> Export
                </button>
                <button
                  className="pause-btn"
                  style={{ flex: 1 }}
                  onClick={() => fileInputRef.current?.click()}
                  disabled={!activeSaveSlot || isSaving}
                >
                  <Upload size={20} /> Import
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                style={{ display: 'none' }}
                onChange={handleImportFile}
              />

              {transferError && (
                <div role="alert" style={{ color: 'var(--color-danger)', fontWeight: 800, fontSize: '0.85rem', textAlign: 'center' }}>
                  {transferError}
                </div>
              )}

              <button
                className="pause-btn"
                onClick={() => setShowCode((visible) => !visible)}
                disabled={!activeSaveSlot || isSaving}
              >
                <ClipboardCopy size={20} /> {showCode ? 'Hide Share Code' : 'Share Code'}
              </button>

              {showCode && (
                <div className="share-code-box">
                  <button className="pause-btn" onClick={handleCopyCode} disabled={isSaving}>
                    Copy my world code
                  </button>
                  {shareCode && (
                    <textarea
                      className="share-code-text"
                      readOnly
                      value={shareCode}
                      aria-label="World share code"
                      onFocus={(event) => event.target.select()}
                    />
                  )}
                  <textarea
                    className="share-code-text"
                    placeholder="Paste a share code here"
                    aria-label="Paste a share code"
                    value={importCode}
                    onChange={(event) => setImportCode(event.target.value)}
                  />
                  <button className="pause-btn" onClick={handleImportCode} disabled={!importCode.trim()}>
                    Import Code
                  </button>
                </div>
              )}

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  className="pause-btn"
                  style={{ flex: 1 }}
                  onClick={() => setActiveTab('journal')}
                >
                  <BookOpen size={20} /> Journal
                </button>
                <button
                  className="pause-btn"
                  style={{ flex: 1 }}
                  onClick={handlePostcard}
                >
                  <Camera size={20} /> Postcard
                </button>
                <button
                  className="pause-btn"
                  style={{ flex: 1 }}
                  onClick={() => useUIStore.getState().openPhotoMode()}
                >
                  <Camera size={20} /> Photo
                </button>
              </div>

              {/* Expedition worlds run without a slot; let the player adopt one. */}
              {!activeSaveSlot && (
                <>
                  <button
                    className="pause-btn"
                    onClick={() => setShowSlotPicker((visible) => !visible)}
                    disabled={isSaving}
                  >
                    <Save size={24} /> {showSlotPicker ? 'Pick a Slot' : 'Save World to a Slot'}
                  </button>
                  {showSlotPicker && (
                    <div className="adopt-slot-list">
                      {(['slot_1', 'slot_2', 'slot_3'] as const).map((slotId) => (
                        <button
                          key={slotId}
                          className="adopt-slot-btn"
                          onClick={() => { void handleAdoptSlot(slotId) }}
                          disabled={isSaving}
                        >
                          <span className="adopt-slot-name">{slotId.replace('_', ' ')}</span>
                          <span className="adopt-slot-detail">
                            {slotSaves[slotId] ? slotSaves[slotId]!.name : 'Empty'}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}

              <div className="pause-section-title">Your world</div>

              <button className="pause-btn" onClick={() => setActiveTab('clans')}>
                <Users size={24} /> Clans
              </button>

              <button className="pause-btn" onClick={() => setActiveTab('settlements')}>
                <Home size={24} /> Settlements
              </button>

              <button className="pause-btn" onClick={() => setActiveTab('chronicle')}>
                <History size={24} /> Chronicle
              </button>

              <div className="pause-section-title">Progress</div>

              <button className="pause-btn" onClick={() => setActiveTab('research')}>
                <FlaskConical size={24} /> Research
              </button>

              <button className="pause-btn" onClick={() => setActiveTab('powers')}>
                <Sparkles size={24} /> Powers
              </button>

              <div className="pause-section-title">Lab</div>

              <button className="pause-btn" onClick={() => setActiveTab('experiments')}>
                <Microscope size={24} /> Experiments
              </button>

              <button className="pause-btn" onClick={() => setActiveTab('breeding')}>
                <Dna size={24} /> Breeding Lab
              </button>

              <div className="pause-section-title">Game</div>

              <button className="pause-btn" onClick={() => setActiveTab('settings')}>
                <Settings size={24} /> Settings
              </button>

              <button className="pause-btn" onClick={handleBrowseExpeditions}>
                <Compass size={24} /> Expeditions
              </button>

              <button className="pause-btn" onClick={handleOpenFieldGuide}>
                <HelpCircle size={24} /> Field Guide & Controls
              </button>

              <div style={{ height: '8px' }} />

              {saveError && (
                <div role="alert" style={{ color: 'var(--color-danger)', fontWeight: 800, fontSize: '0.85rem', textAlign: 'center' }}>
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
          ) : activeTab === 'journal' ? (
            <>
              <JournalPanel />
              <button className="pause-btn" onClick={() => setActiveTab('main')}>
                <Check size={24} /> Back
              </button>
            </>
          ) : activeTab === 'research' ? (
            <>
              <ResearchPanel />
              <button className="pause-btn" onClick={() => setActiveTab('main')}>
                <Check size={24} /> Back
              </button>
            </>
          ) : activeTab === 'clans' ? (
            <>
              <ClanPanel />
              <button className="pause-btn" onClick={() => setActiveTab('main')}>
                <Check size={24} /> Back
              </button>
            </>
          ) : activeTab === 'settlements' ? (
            <>
              <SettlementPanel />
              <button className="pause-btn" onClick={() => setActiveTab('main')}>
                <Check size={24} /> Back
              </button>
            </>
          ) : activeTab === 'chronicle' ? (
            <>
              <ChroniclePanel />
              <button className="pause-btn" onClick={() => setActiveTab('main')}>
                <Check size={24} /> Back
              </button>
            </>
          ) : activeTab === 'powers' ? (
            <>
              <PowersPanel />
              <button className="pause-btn" onClick={() => setActiveTab('main')}>
                <Check size={24} /> Back
              </button>
            </>
          ) : activeTab === 'experiments' ? (
            <>
              <ExperimentsPanel />
              <button className="pause-btn" onClick={() => setActiveTab('main')}>
                <Check size={24} /> Back
              </button>
            </>
          ) : activeTab === 'breeding' ? (
            <>
              <BreedingPanel />
              <button className="pause-btn" onClick={() => setActiveTab('main')}>
                <Check size={24} /> Back
              </button>
            </>
          ) : (
            <>
              <SettingsControls />

              <div style={{ height: '16px' }} />

              <CheckForUpdatesButton />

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
