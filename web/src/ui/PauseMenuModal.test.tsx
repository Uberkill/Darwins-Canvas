import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const saves = vi.hoisted(() => ({
  saveGame: vi.fn(),
  exportSave: vi.fn(),
  importSave: vi.fn(),
  listSaves: vi.fn(),
  SAVE_FILE_EXTENSION: '.dcanvas.json',
}))

vi.mock('../utils/saveSystem', () => saves)

const postcard = vi.hoisted(() => ({
  drawPostcard: vi.fn(),
  canvasToBlob: vi.fn(),
  shareOrDownloadPostcard: vi.fn(),
}))

vi.mock('../utils/postcard', () => postcard)
vi.mock('../features/journal/JournalPanel', () => ({ JournalPanel: () => <div>JOURNAL PANEL</div> }))
vi.mock('./components/SettingsControls', () => ({ SettingsControls: () => <div>SETTINGS CONTROLS</div> }))
vi.mock('./components/CheckForUpdatesButton', () => ({ CheckForUpdatesButton: () => <div>CHECK UPDATES</div> }))
vi.mock('./ResearchPanel', () => ({ ResearchPanel: () => <div>RESEARCH PANEL</div> }))
vi.mock('../features/clans/ClanPanel', () => ({ ClanPanel: () => <div>CLAN PANEL</div> }))
vi.mock('../features/settlements/SettlementPanel', () => ({ SettlementPanel: () => <div>SETTLEMENT PANEL</div> }))
vi.mock('../features/chronicle/ChroniclePanel', () => ({ ChroniclePanel: () => <div>CHRONICLE PANEL</div> }))
vi.mock('../features/powers/PowersPanel', () => ({ PowersPanel: () => <div>POWERS PANEL</div> }))
vi.mock('../features/experiments/ExperimentsPanel', () => ({ ExperimentsPanel: () => <div>EXPERIMENTS PANEL</div> }))
vi.mock('../features/breeding/BreedingPanel', () => ({ BreedingPanel: () => <div>BREEDING PANEL</div> }))

import { PauseMenuModal } from './PauseMenuModal'
import { encodeShareCode } from '../utils/shareCode'
import { useUIStore } from '../store/useUIStore'
import { useEngineStore } from '../store/useEngineStore'
import { worldRef } from '../engine/worldRef'

describe('PauseMenuModal', () => {
  let quit: ReturnType<typeof vi.fn>
  let canvas: HTMLCanvasElement | null = null

  beforeEach(() => {
    quit = vi.fn()
    window.addEventListener('QUIT_TO_TITLE', quit as EventListener)
    useUIStore.setState({ isPauseMenuOpen: true, confirmDialog: null, isTutorialOpen: false })
    useEngineStore.setState({ activeSaveSlot: 'slot_1', pendingMapName: 'Test World', pendingTitleMenu: null })
    saves.saveGame.mockReset().mockResolvedValue(undefined)
    saves.exportSave.mockReset()
    saves.importSave.mockReset().mockResolvedValue(undefined)
    saves.listSaves.mockReset().mockResolvedValue([])
    postcard.drawPostcard.mockReset().mockReturnValue({ fake: true })
    postcard.canvasToBlob.mockReset().mockResolvedValue(new Blob(['png']))
    postcard.shareOrDownloadPostcard.mockReset().mockResolvedValue(undefined)
    vi.stubGlobal('URL', { ...URL, createObjectURL: vi.fn(() => 'blob:url'), revokeObjectURL: vi.fn() })
  })

  afterEach(() => {
    window.removeEventListener('QUIT_TO_TITLE', quit as EventListener)
    canvas?.remove()
    canvas = null
    vi.unstubAllGlobals()
  })

  it('renders nothing when closed', () => {
    useUIStore.setState({ isPauseMenuOpen: false })
    const { container } = render(<PauseMenuModal />)

    expect(container).toBeEmptyDOMElement()
  })

  it('resumes the game', () => {
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Resume Game/ }))

    expect(useUIStore.getState().isPauseMenuOpen).toBe(false)
  })

  it('saves manually and confirms success', async () => {
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Manual Save/ }))

    expect(await screen.findByText('Saved!')).toBeInTheDocument()
    expect(saves.saveGame).toHaveBeenCalledWith('slot_1', worldRef.current, 'Test World')
  })

  it('shows an error when the manual save fails', async () => {
    saves.saveGame.mockRejectedValue(new Error('quota'))
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Manual Save/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/Save failed/)
  })

  it('saves before quitting', async () => {
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Save & Quit/ }))

    await waitFor(() => expect(quit).toHaveBeenCalled())
    expect(saves.saveGame).toHaveBeenCalled()
    expect(useUIStore.getState().isPauseMenuOpen).toBe(false)
  })

  it('never quits when the save fails', async () => {
    saves.saveGame.mockRejectedValue(new Error('quota'))
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Save & Quit/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/Save failed/)
    expect(quit).not.toHaveBeenCalled()
  })

  it('confirms before leaving an unslotted world', () => {
    useEngineStore.setState({ activeSaveSlot: null })
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Save & Quit/ }))

    const dialog = useUIStore.getState().confirmDialog
    expect(dialog?.message).toMatch(/Leave this world/)
    dialog?.onConfirm?.()
    expect(quit).toHaveBeenCalled()
  })

  it('exports the active save as a download', async () => {
    saves.exportSave.mockResolvedValue(new Blob(['{}']))
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Export/ }))

    await waitFor(() => expect(click).toHaveBeenCalled())
    expect(saves.exportSave).toHaveBeenCalledWith('slot_1')
    expect(URL.createObjectURL).toHaveBeenCalled()
    click.mockRestore()
  })

  it('reports an empty slot on export', async () => {
    saves.exportSave.mockResolvedValue(null)
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Export/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Nothing to export in this slot.')
  })

  it('builds a share code from the active save', async () => {
    saves.exportSave.mockResolvedValue(new Blob(['{"save":1}']))
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Share Code/ }))
    fireEvent.click(screen.getByRole('button', { name: /Copy my world code/ }))

    const field = await screen.findByLabelText('World share code') as HTMLTextAreaElement
    expect(field.value.startsWith('DC1')).toBe(true)
  })

  it('imports a pasted share code after confirmation', async () => {
    const code = await encodeShareCode('{"save":1}')
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Share Code/ }))
    fireEvent.change(screen.getByLabelText('Paste a share code'), { target: { value: code } })
    fireEvent.click(screen.getByRole('button', { name: 'Import Code' }))

    await waitFor(() => expect(useUIStore.getState().confirmDialog).not.toBeNull())
    await useUIStore.getState().confirmDialog?.onConfirm?.()

    expect(saves.importSave).toHaveBeenCalledWith('slot_1', '{"save":1}')
  })

  it('rejects a malformed share code', async () => {
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Share Code/ }))
    fireEvent.change(screen.getByLabelText('Paste a share code'), { target: { value: 'junk' } })
    fireEvent.click(screen.getByRole('button', { name: 'Import Code' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/share code/)
  })

  it('imports a save file after confirmation', async () => {
    render(<PauseMenuModal />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    Object.defineProperty(input, 'files', {
      configurable: true,
      value: [{ text: async () => '{"save":1}' }],
    })

    fireEvent.change(input)

    await waitFor(() => expect(useUIStore.getState().confirmDialog).not.toBeNull())
    const dialog = useUIStore.getState().confirmDialog
    expect(dialog?.message).toMatch(/Importing will replace/)
    await dialog?.onConfirm?.()

    expect(saves.importSave).toHaveBeenCalledWith('slot_1', '{"save":1}')
    expect(quit).toHaveBeenCalled()
  })

  it('adopts an empty slot for an expedition world', async () => {
    useEngineStore.setState({ activeSaveSlot: null })
    saves.listSaves.mockResolvedValue([{ id: 'slot_1', name: 'Existing World' }])
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Save World to a Slot/ }))

    expect(await screen.findByText('Existing World')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /slot 2/ }))

    await waitFor(() => expect(useEngineStore.getState().activeSaveSlot).toBe('slot_2'))
    expect(saves.saveGame).toHaveBeenCalledWith('slot_2', worldRef.current, 'Test World (Continued)')
  })

  it('confirms before overwriting an occupied slot', async () => {
    useEngineStore.setState({ activeSaveSlot: null })
    saves.listSaves.mockResolvedValue([{ id: 'slot_1', name: 'Existing World' }])
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Save World to a Slot/ }))
    fireEvent.click(await screen.findByRole('button', { name: /slot 1/ }))

    const dialog = useUIStore.getState().confirmDialog
    expect(dialog?.message).toMatch(/Overwrite "Existing World"/)
  })

  it('switches between the journal and settings tabs', () => {
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: 'Journal' }))
    expect(screen.getByText('JOURNAL PANEL')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    expect(screen.getByText('SETTINGS CONTROLS')).toBeInTheDocument()
    expect(screen.getByText('CHECK UPDATES')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Apply & Back/ }))

    expect(screen.getByRole('button', { name: /Resume Game/ })).toBeInTheDocument()
  })

  it('opens the research tab and comes back', () => {
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: 'Progress' }))
    expect(screen.getByText('RESEARCH PANEL')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Menu' }))
    expect(screen.getByRole('button', { name: /Resume Game/ })).toBeInTheDocument()
  })

  it('opens the clans tab and comes back', () => {
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: 'World' }))
    expect(screen.getByText('CLAN PANEL')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Menu' }))
    expect(screen.getByRole('button', { name: /Resume Game/ })).toBeInTheDocument()
  })

  it('opens the settlements tab and comes back', () => {
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: 'World' }))
    fireEvent.click(screen.getByRole('button', { name: 'Settlements' }))
    expect(screen.getByText('SETTLEMENT PANEL')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Menu' }))
    expect(screen.getByRole('button', { name: /Resume Game/ })).toBeInTheDocument()
  })

  it('opens the chronicle tab and comes back', () => {
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: 'World' }))
    fireEvent.click(screen.getByRole('button', { name: 'Chronicle' }))
    expect(screen.getByText('CHRONICLE PANEL')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Menu' }))
    expect(screen.getByRole('button', { name: /Resume Game/ })).toBeInTheDocument()
  })

  it('opens the powers tab and comes back', () => {
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: 'Progress' }))
    fireEvent.click(screen.getByRole('button', { name: 'Powers' }))
    expect(screen.getByText('POWERS PANEL')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Menu' }))
    expect(screen.getByRole('button', { name: /Resume Game/ })).toBeInTheDocument()
  })

  it('opens the experiments tab and comes back', () => {
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: 'Lab' }))
    expect(screen.getByText('EXPERIMENTS PANEL')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Menu' }))
    expect(screen.getByRole('button', { name: /Resume Game/ })).toBeInTheDocument()
  })

  it('opens the breeding lab and remembers the last panel', () => {
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: 'Lab' }))
    fireEvent.click(screen.getByRole('button', { name: 'Breeding Lab' }))
    expect(screen.getByText('BREEDING PANEL')).toBeInTheDocument()

    // Leaving and coming back lands on the same panel, not the first one.
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }))
    fireEvent.click(screen.getByRole('button', { name: 'Lab' }))
    expect(screen.getByText('BREEDING PANEL')).toBeInTheDocument()
  })

  it('opens the field guide and closes the pause menu', () => {
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Field Guide & Controls/ }))

    expect(useUIStore.getState().isTutorialOpen).toBe(true)
    expect(useUIStore.getState().isPauseMenuOpen).toBe(false)
  })

  it('draws and shares a postcard from the live canvas', async () => {
    canvas = document.createElement('canvas')
    canvas.setAttribute('aria-label', 'Living terrarium ecosystem')
    document.body.appendChild(canvas)
    worldRef.current.journal = [
      { t: 3, type: 'WEATHER', textKey: 'weather', data: { weather: 'rain' } },
    ]
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Postcard/ }))

    await waitFor(() => expect(postcard.shareOrDownloadPostcard).toHaveBeenCalled())
    expect(postcard.drawPostcard).toHaveBeenCalledWith(
      canvas, worldRef.current, 'Test World', 'Weather turned to rain',
    )
    expect(postcard.canvasToBlob).toHaveBeenCalledWith({ fake: true })
    worldRef.current.journal = []
  })

  it('does nothing for a postcard without a canvas', () => {
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Postcard/ }))

    expect(postcard.drawPostcard).not.toHaveBeenCalled()
  })

  it('survives a postcard failure', async () => {
    canvas = document.createElement('canvas')
    canvas.setAttribute('aria-label', 'Living terrarium ecosystem')
    document.body.appendChild(canvas)
    postcard.drawPostcard.mockImplementation(() => { throw new Error('boom') })
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Postcard/ }))

    await waitFor(() => expect(error).toHaveBeenCalledWith('Postcard failed:', expect.any(Error)))
    error.mockRestore()
  })

  it('reports a failed export', async () => {
    saves.exportSave.mockRejectedValue(new Error('nope'))
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Export/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Export failed. Try again.')
    error.mockRestore()
  })

  it('reports an unreadable import file', async () => {
    render(<PauseMenuModal />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    Object.defineProperty(input, 'files', {
      configurable: true,
      value: [{ text: async () => { throw new Error('io') } }],
    })

    fireEvent.change(input)

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not read that file.')
  })

  it('reports an import failure after confirmation', async () => {
    saves.importSave.mockRejectedValue(new Error('bad save'))
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<PauseMenuModal />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    Object.defineProperty(input, 'files', { configurable: true, value: [{ text: async () => '{}' }] })
    fireEvent.change(input)
    await waitFor(() => expect(useUIStore.getState().confirmDialog).not.toBeNull())

    await act(async () => { await useUIStore.getState().confirmDialog?.onConfirm?.() })

    expect(await screen.findByRole('alert')).toHaveTextContent('bad save')
    error.mockRestore()
  })

  it('reports a failed slot adoption', async () => {
    useEngineStore.setState({ activeSaveSlot: null })
    saves.saveGame.mockRejectedValue(new Error('quota'))
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<PauseMenuModal />)
    fireEvent.click(screen.getByRole('button', { name: /Save World to a Slot/ }))

    fireEvent.click(await screen.findByRole('button', { name: /slot 2/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/Save failed/)
    error.mockRestore()
  })

  it('still shows the slots when listing saves fails', async () => {
    useEngineStore.setState({ activeSaveSlot: null })
    saves.listSaves.mockRejectedValue(new Error('db gone'))
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Save World to a Slot/ }))

    await waitFor(() => expect(error).toHaveBeenCalledWith('Failed to list saves', expect.any(Error)))
    expect(screen.getAllByText('Empty')).toHaveLength(3)
    error.mockRestore()
  })

  it('confirms before browsing expeditions from a saved world', () => {
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Expeditions/ }))
    const dialog = useUIStore.getState().confirmDialog
    expect(dialog?.message).toMatch(/browse Expeditions/)
    dialog?.onConfirm?.()

    expect(useEngineStore.getState().pendingTitleMenu).toBe('SCENARIOS')
    expect(quit).toHaveBeenCalled()
  })

  it('warns that an unsaved expedition will be lost', () => {
    useEngineStore.setState({ activeSaveSlot: null })
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Expeditions/ }))

    expect(useUIStore.getState().confirmDialog?.message).toMatch(/not saved and will be lost/)
  })

  it('ignores a save list that arrives after the picker closes', async () => {
    useEngineStore.setState({ activeSaveSlot: null })
    let resolve!: (value: unknown[]) => void
    saves.listSaves.mockReturnValue(new Promise((r) => { resolve = r }))
    const { unmount } = render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Save World to a Slot/ }))
    unmount()
    resolve([])
    await Promise.resolve()
    await Promise.resolve()
  })

  it('does nothing for a manual save without an active slot', () => {
    useEngineStore.setState({ activeSaveSlot: null })
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Manual Save/ }))

    expect(saves.saveGame).not.toHaveBeenCalled()
  })

  it('ignores a file input change with no file', () => {
    render(<PauseMenuModal />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    Object.defineProperty(input, 'files', { configurable: true, value: [] })

    fireEvent.change(input)

    expect(useUIStore.getState().confirmDialog).toBeNull()
  })

  it('overwrites an occupied slot after confirmation', async () => {
    useEngineStore.setState({ activeSaveSlot: null, pendingMapName: null })
    saves.listSaves.mockResolvedValue([
      { id: 'slot_1', name: 'Existing World' },
      { id: 'slot_9', name: 'Ignored World' },
    ])
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Save World to a Slot/ }))
    fireEvent.click(await screen.findByRole('button', { name: /slot 1/ }))
    // A save for a slot outside the picker is ignored.
    expect(screen.queryByText('Ignored World')).not.toBeInTheDocument()

    await act(async () => { useUIStore.getState().confirmDialog?.onConfirm?.() })

    await waitFor(() => expect(useEngineStore.getState().activeSaveSlot).toBe('slot_1'))
    expect(saves.saveGame).toHaveBeenCalledWith('slot_1', worldRef.current, 'Expedition (Continued)')
  })

  it('does not share a postcard that cannot be encoded', async () => {
    canvas = document.createElement('canvas')
    canvas.setAttribute('aria-label', 'Living terrarium ecosystem')
    document.body.appendChild(canvas)
    postcard.canvasToBlob.mockResolvedValue(null)
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Postcard/ }))

    await waitFor(() => expect(postcard.canvasToBlob).toHaveBeenCalled())
    expect(postcard.shareOrDownloadPostcard).not.toHaveBeenCalled()
  })

  it('names a postcard from the world when there is no slot', async () => {
    useEngineStore.setState({ activeSaveSlot: null, pendingMapName: null })
    canvas = document.createElement('canvas')
    canvas.setAttribute('aria-label', 'Living terrarium ecosystem')
    document.body.appendChild(canvas)
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Postcard/ }))

    await waitFor(() =>
      expect(postcard.drawPostcard).toHaveBeenCalledWith(canvas, worldRef.current, "Darwin's Canvas", undefined),
    )
  })

  it('opens the file picker from the import button', () => {
    const click = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {})
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Import/ }))

    expect(click).toHaveBeenCalled()
    click.mockRestore()
  })

  it('falls back to generated names for saves and exports', async () => {
    useEngineStore.setState({ pendingMapName: null })
    let download = ''
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      download = this.download
    })
    saves.exportSave.mockResolvedValue(new Blob(['{}']))
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Manual Save/ }))
    await waitFor(() => expect(saves.saveGame).toHaveBeenCalledWith('slot_1', worldRef.current, 'Ecosystem 1'))

    fireEvent.click(screen.getByRole('button', { name: /Export/ }))
    await waitFor(() => expect(download).toBe('darwins-canvas.dcanvas.json'))
    click.mockRestore()
  })

  it('opens photo mode from the pause menu', () => {
    render(<PauseMenuModal />)

    fireEvent.click(screen.getByRole('button', { name: /Photo/ }))

    expect(useUIStore.getState().isPhotoMode).toBe(true)
    expect(useUIStore.getState().isPauseMenuOpen).toBe(false)
    useUIStore.setState({ isPhotoMode: false })
  })

  it('reports a generic import failure for a non-Error rejection', async () => {
    saves.importSave.mockRejectedValue('boom')
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<PauseMenuModal />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    Object.defineProperty(input, 'files', { configurable: true, value: [{ text: async () => '{}' }] })
    fireEvent.change(input)
    await waitFor(() => expect(useUIStore.getState().confirmDialog).not.toBeNull())

    await act(async () => { await useUIStore.getState().confirmDialog?.onConfirm?.() })

    expect(await screen.findByRole('alert')).toHaveTextContent('Import failed.')
    error.mockRestore()
  })
})
