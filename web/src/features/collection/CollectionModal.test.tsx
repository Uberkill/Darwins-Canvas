import { render, screen, fireEvent, act, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { CollectionModal } from './CollectionModal'
import { useCollectionStore } from './useCollectionStore'
import { getCollectionBlob } from './collectionDB'
import { useUIStore } from '../../store/useUIStore'
import { useEngineStore } from '../../store/useEngineStore'
import { useMilestoneStore } from '../milestones/useMilestoneStore'
import { useRewardsStore } from '../rewards/useRewardsStore'
import { useHallOfFameStore } from '../hallOfFame/useHallOfFameStore'
import type { CollectionMeta } from './collectionDB'

vi.mock('./collectionDB', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./collectionDB')>()
  return {
    ...actual,
    getCollectionBlob: vi.fn(),
    getCollectionThumbnail: vi.fn().mockResolvedValue(null),
    saveToCollection: vi.fn(),
  }
})

vi.mock('../../engine/audioEngine', () => ({
  audio: { playUIPop: vi.fn(), playUIClick: vi.fn() },
}))

const card = vi.hoisted(() => ({ drawCreatureCard: vi.fn() }))
vi.mock('../../utils/creatureCard', () => card)

const postcard = vi.hoisted(() => ({
  canvasToBlob: vi.fn(),
  shareOrDownloadPostcard: vi.fn(),
}))
vi.mock('../../utils/postcard', () => postcard)

import { drawCreatureCard } from '../../utils/creatureCard'
import { canvasToBlob, shareOrDownloadPostcard } from '../../utils/postcard'
import { saveToCollection } from './collectionDB'
import { encodeCreatureCode } from '../../utils/creatureCode'

const meta = (over: Partial<CollectionMeta> = {}): CollectionMeta => ({
  id: 'collect_1',
  catalogId: 1,
  name: 'Chunky Potato',
  size: 'MEDIUM',
  movement: 'CRAWLER',
  diet: 'HERBIVORE',
  dateSaved: 1000,
  ...over,
})

const blob = {
  id: 'collect_1',
  drawingData: 'data:image/png;base64,body',
  decals: [],
  bakedSprites: { IDLE: 'data:image/png;base64,idle', SLEEPING: 's', EATING: 'e', FIGHTING: 'f' },
}

const catalogNames = (container: HTMLElement) =>
  [...container.querySelectorAll('.collection-catalog-item-name')].map((el) => el.textContent)

describe('CollectionModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;(getCollectionBlob as any).mockResolvedValue(blob)
    useCollectionStore.setState({
      isOpen: false,
      metadata: [],
      selectedId: null,
      storage: null,
      isFull: false,
      closeCollection: vi.fn(),
      selectCreature: vi.fn(),
      removeCreature: vi.fn().mockResolvedValue(undefined),
      openCollection: vi.fn().mockResolvedValue(undefined),
    })
    useMilestoneStore.setState({ load: vi.fn().mockResolvedValue(undefined) })
    useRewardsStore.setState({ load: vi.fn().mockResolvedValue(undefined) })
    useHallOfFameStore.setState({ entries: [] })
    vi.mocked(drawCreatureCard).mockReturnValue({} as HTMLCanvasElement)
    vi.mocked(canvasToBlob).mockResolvedValue(new Blob(['png']))
    vi.mocked(shareOrDownloadPostcard).mockResolvedValue(undefined)
    useUIStore.setState({ confirmDialog: null })
    vi.stubGlobal('matchMedia', vi.fn().mockImplementation((query: string) => ({
      matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn(),
    })))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('renders nothing while closed', () => {
    const { container } = render(<CollectionModal />)
    expect(container.firstChild).toBeNull()
  })

  it('shows the empty state with no saved creatures', () => {
    useCollectionStore.setState({ isOpen: true })
    render(<CollectionModal />)
    expect(screen.getByText(/Discover creatures to fill these pages/)).toBeInTheDocument()
  })

  it('asks to pick a creature when none is selected', () => {
    useCollectionStore.setState({ isOpen: true, metadata: [meta()] })
    render(<CollectionModal />)
    expect(screen.getByText(/Select a creature from the catalog/)).toBeInTheDocument()
  })

  it('shows the selected creature card, name and spawn action', async () => {
    useCollectionStore.setState({ isOpen: true, metadata: [meta()], selectedId: 'collect_1' })
    render(<CollectionModal />)

    const cards = await screen.findAllByAltText('Chunky Potato')
    expect(cards.some((img) => img.getAttribute('src') === 'data:image/png;base64,idle')).toBe(true)
    expect(screen.getByRole('heading', { name: 'Chunky Potato' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Spawn/ })).toBeInTheDocument()
  })

  it('shows the storage meter and the full banner', () => {
    useCollectionStore.setState({
      isOpen: true,
      metadata: [meta()],
      storage: { usage: 10 * 1024 * 1024, quota: 100 * 1024 * 1024 },
      isFull: true,
    })
    render(<CollectionModal />)

    expect(screen.getByText('10.0 MB / 100.0 MB used')).toBeInTheDocument()
    expect(screen.getByText(/Darwinpedia is full/)).toBeInTheDocument()
    expect(screen.getByText(/1 \/ 250 creatures/)).toBeInTheDocument()
  })

  it('shares the selected creature as a card', async () => {
    useCollectionStore.setState({ isOpen: true, metadata: [meta()], selectedId: 'collect_1' })
    render(<CollectionModal />)
    await screen.findAllByAltText('Chunky Potato')

    fireEvent.click(screen.getByRole('button', { name: 'Share creature card' }))

    await waitFor(() => expect(shareOrDownloadPostcard).toHaveBeenCalled())
    expect(drawCreatureCard).toHaveBeenCalledWith(
      expect.any(HTMLImageElement),
      expect.objectContaining({ name: 'Chunky Potato', diet: 'HERBIVORE' }),
    )
    expect(shareOrDownloadPostcard).toHaveBeenCalledWith(
      expect.any(Blob), 'darwins-canvas-creature.png', "Chunky Potato - Darwin's Canvas",
    )
  })

  it('builds a creature share code', async () => {
    useCollectionStore.setState({ isOpen: true, metadata: [meta()], selectedId: 'collect_1' })
    render(<CollectionModal />)
    await screen.findAllByAltText('Chunky Potato')

    fireEvent.click(screen.getByRole('button', { name: 'Share / Import Code' }))
    fireEvent.click(screen.getByRole('button', { name: 'Copy creature code' }))

    const field = await screen.findByLabelText('Creature share code') as HTMLTextAreaElement
    expect(field.value.startsWith('DC1')).toBe(true)
  })

  it('imports a creature share code into the collection', async () => {
    const code = await encodeCreatureCode({
      kind: 'creature', name: 'Imported', diet: 'HERBIVORE', movement: 'CRAWLER', size: 'SMALL',
      kills: 0, foodEaten: 0, age: 0, drawingData: 'data:image/png;base64,abc', decals: [],
    })
    useCollectionStore.setState({ isOpen: true, metadata: [meta()] })
    render(<CollectionModal />)

    fireEvent.click(screen.getByRole('button', { name: 'Share / Import Code' }))
    fireEvent.change(screen.getByLabelText('Paste a creature code'), { target: { value: code } })
    fireEvent.click(screen.getByRole('button', { name: 'Import creature code' }))

    await waitFor(() => expect(saveToCollection).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Imported', size: 'SMALL', diet: 'HERBIVORE' }),
    ))
    expect(useCollectionStore.getState().openCollection).toHaveBeenCalled()
  })

  it('rejects a malformed creature code', async () => {
    useCollectionStore.setState({ isOpen: true, metadata: [meta()] })
    render(<CollectionModal />)

    fireEvent.click(screen.getByRole('button', { name: 'Share / Import Code' }))
    fireEvent.change(screen.getByLabelText('Paste a creature code'), { target: { value: 'junk' } })
    fireEvent.click(screen.getByRole('button', { name: 'Import creature code' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/share code/i)
    expect(saveToCollection).not.toHaveBeenCalled()
  })

  it('deletes the selected creature after confirmation', async () => {
    const removeCreature = vi.fn().mockResolvedValue(undefined)
    useCollectionStore.setState({ isOpen: true, metadata: [meta()], selectedId: 'collect_1', removeCreature })
    useUIStore.setState({
      requestConfirm: (_message, onConfirm) => onConfirm(),
    })
    render(<CollectionModal />)
    await screen.findAllByAltText('Chunky Potato')

    fireEvent.click(screen.getByRole('button', { name: 'Delete creature from collection' }))

    expect(removeCreature).toHaveBeenCalledWith('collect_1')
  })

  it('switches the catalog to the species cards and back', () => {
    useCollectionStore.setState({ isOpen: true, metadata: [meta()] })
    render(<CollectionModal />)

    fireEvent.click(screen.getByRole('tab', { name: 'Species' }))
    expect(screen.getByText('1 of 27 species documented')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Hall of Fame' }))
    expect(screen.getByText(/No legends yet/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Creatures' }))
    expect(screen.queryByText('1 of 27 species documented')).not.toBeInTheDocument()
    expect(screen.queryByText(/No legends yet/)).not.toBeInTheDocument()
  })

  it('searches the catalog by name', () => {
    useCollectionStore.setState({
      isOpen: true,
      metadata: [
        meta({ id: 'a', catalogId: 1, name: 'Zebra Fish' }),
        meta({ id: 'b', catalogId: 2, name: 'Alpha Bug' }),
      ],
    })
    const { container } = render(<CollectionModal />)

    fireEvent.change(screen.getByLabelText('Search creatures'), { target: { value: 'zeb' } })

    expect(catalogNames(container)).toEqual(['Zebra Fish'])
  })

  it('sorts the catalog by number, name and newest', () => {
    useCollectionStore.setState({
      isOpen: true,
      metadata: [
        meta({ id: 'a', catalogId: 3, name: 'Alpha Bug', dateSaved: 300 }),
        meta({ id: 'b', catalogId: 1, name: 'Zebra Fish', dateSaved: 100 }),
        meta({ id: 'c', catalogId: 2, name: 'Moss Snail', dateSaved: 200 }),
      ],
    })
    const { container } = render(<CollectionModal />)

    expect(catalogNames(container)).toEqual(['Zebra Fish', 'Moss Snail', 'Alpha Bug'])

    fireEvent.click(screen.getByRole('button', { name: 'A-Z' }))
    expect(catalogNames(container)).toEqual(['Alpha Bug', 'Moss Snail', 'Zebra Fish'])

    fireEvent.click(screen.getByRole('button', { name: 'Newest' }))
    expect(catalogNames(container)).toEqual(['Alpha Bug', 'Moss Snail', 'Zebra Fish'])
    expect(screen.getByRole('button', { name: 'Newest' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Catalog' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('explains when no creature matches the search', () => {
    useCollectionStore.setState({ isOpen: true, metadata: [meta()] })
    render(<CollectionModal />)

    fireEvent.change(screen.getByLabelText('Search creatures'), { target: { value: 'dragon' } })

    expect(screen.getByText('No creatures match "dragon".')).toBeInTheDocument()
  })

  it('closes from the close button', () => {
    const closeCollection = vi.fn()
    useCollectionStore.setState({ isOpen: true, closeCollection })
    render(<CollectionModal />)

    fireEvent.click(screen.getByRole('button', { name: 'Close Collection' }))

    expect(closeCollection).toHaveBeenCalled()
  })

  it('logs a failed blob load and falls back to the empty pane', async () => {
    ;(getCollectionBlob as any).mockRejectedValue(new Error('db gone'))
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    useCollectionStore.setState({ isOpen: true, metadata: [meta()], selectedId: 'collect_1' })
    render(<CollectionModal />)

    await waitFor(() => expect(error).toHaveBeenCalledWith('Failed to load creature blob', expect.any(Error)))
    expect(screen.getByText(/Select a creature from the catalog/)).toBeInTheDocument()
    error.mockRestore()
  })

  it('logs a failed delete', async () => {
    const removeCreature = vi.fn().mockRejectedValue(new Error('nope'))
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    useCollectionStore.setState({ isOpen: true, metadata: [meta()], selectedId: 'collect_1', removeCreature })
    useUIStore.setState({ requestConfirm: (_message, onConfirm) => onConfirm() })
    render(<CollectionModal />)
    await screen.findAllByAltText('Chunky Potato')

    fireEvent.click(screen.getByRole('button', { name: 'Delete creature from collection' }))

    await waitFor(() =>
      expect(error).toHaveBeenCalledWith('Failed to delete creature from collection', expect.any(Error)),
    )
    error.mockRestore()
  })

  it('queues the selected creature for spawning', async () => {
    vi.useFakeTimers()
    const closeCollection = vi.fn()
    useCollectionStore.setState({ isOpen: true, metadata: [meta()], selectedId: 'collect_1', closeCollection })
    useEngineStore.setState({ pendingCreature: null })
    render(<CollectionModal />)
    await act(async () => { await Promise.resolve() })

    fireEvent.click(screen.getByRole('button', { name: /Spawn/ }))

    expect(useEngineStore.getState().pendingCreature?.name).toBe('Chunky Potato')
    act(() => { vi.advanceTimersByTime(1500) })
    expect(closeCollection).toHaveBeenCalled()
  })
})
