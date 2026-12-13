import { render, screen, fireEvent, act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WorldMapModal } from './WorldMapModal'
import { drawWorldMap } from '../utils/worldMapDraw'
import { DIET_COLORS_SAFE } from '../utils/palette'
import { useUIStore } from '../store/useUIStore'
import { useSettingsStore } from '../store/useSettingsStore'
import { worldRef } from '../engine/worldRef'
import { createMockCreature, createMockPlant, createMockWorld } from '../test/factories'
import { createFakeContext, stubCanvasContext } from '../test/fakeCanvas'

describe('drawWorldMap', () => {
  it('paints terrain, life and the camera frame', () => {
    const ctx = createFakeContext()
    const world = createMockWorld()
    world.scratchpad.terrain = new Uint8Array(4).fill(2)
    world.scratchpad.terrainWidth = 2
    world.scratchpad.terrainHeight = 2
    world.creatures = [createMockCreature(), createMockCreature({ diet: 'CARNIVORE' })]
    world.plants = [createMockPlant(), createMockPlant({ type: 'MEAT' })]

    drawWorldMap(ctx, world, 400, 300, 800, 600)

    // Background, four terrain cells and two plants; two creatures; two camera strokes.
    expect(ctx.fillRect).toHaveBeenCalledTimes(1 + 4 + 2)
    expect(ctx.arc).toHaveBeenCalledTimes(2)
    expect(ctx.strokeRect).toHaveBeenCalledTimes(2)
  })

  it('uses the colour-blind-safe diet set when asked', () => {
    const ctx = createFakeContext()
    const world = createMockWorld()
    world.creatures = [createMockCreature({ diet: 'CARNIVORE' })]

    drawWorldMap(ctx, world, 400, 300, 800, 600, true)

    expect(ctx.fillStyle).toBe(DIET_COLORS_SAFE.CARNIVORE)
  })

  it('washes clan territory under its settlements', () => {
    const ctx = createFakeContext()
    const world = createMockWorld()
    world.clans = [{ id: 'clan-a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0 }]
    world.structures = [{
      id: 's1', type: 'NEST', x: 100, y: 100, clanId: 'clan-a',
      health: 1, maxHealth: 1, progress: 1, wood: 0,
    }]

    drawWorldMap(ctx, world, 400, 300, 800, 600)

    expect(ctx.ellipse).toHaveBeenCalled()
  })

  it('draws without terrain', () => {
    const ctx = createFakeContext()
    const world = createMockWorld()
    expect(() => drawWorldMap(ctx, world, 400, 300, 800, 600)).not.toThrow()
    expect(ctx.fillRect).toHaveBeenCalledTimes(1) // background only
  })
})

describe('WorldMapModal', () => {
  const original = worldRef.current

  beforeEach(() => {
    stubCanvasContext()
    worldRef.current = createMockWorld({ worldWidth: 2000, worldHeight: 1000 })
    worldRef.current.creatures = [createMockCreature()]
    useUIStore.setState({
      isWorldMapOpen: true,
      cameraMode: 'TRACKING',
      selectedCreatureId: 'pinned',
    })
  })

  afterEach(() => {
    worldRef.current = original
    vi.restoreAllMocks()
  })

  it('renders nothing while closed', () => {
    useUIStore.setState({ isWorldMapOpen: false })
    const { container } = render(<WorldMapModal />)
    expect(container).toBeEmptyDOMElement()
  })

  it('shows the map dialog and legend', () => {
    render(<WorldMapModal />)
    expect(screen.getByRole('dialog', { name: 'World map' })).toBeInTheDocument()
    expect(screen.getByText('Herbivore')).toBeInTheDocument()
    expect(screen.getByText('Camera')).toBeInTheDocument()
  })

  it('shows the safe palette in the legend when enabled', () => {
    useSettingsStore.setState({ colorBlindSafe: true })
    render(<WorldMapModal />)

    const dot = screen.getByText('Herbivore').parentElement?.querySelector('.legend-dot')
    expect(dot?.getAttribute('style')).toContain('rgb(54, 197, 240)')

    useSettingsStore.setState({ colorBlindSafe: false })
  })

  it('moves the camera to a clicked spot and stops tracking', () => {
    render(<WorldMapModal />)
    const canvas = screen.getByLabelText(/Terrain, creatures and camera position/)
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, width: 720, height: 420, right: 720, bottom: 420, x: 0, y: 0,
      toJSON: () => ({}),
    } as DOMRect)

    fireEvent.click(canvas, { clientX: 360, clientY: 210 })

    // The canvas centre is the world centre: 1000 x (1000 * 0.4).
    expect(worldRef.current.camera.x).toBeCloseTo(1000, 0)
    expect(worldRef.current.camera.y).toBeCloseTo(200, 0)
    expect(useUIStore.getState().cameraMode).toBe('FREE')
    expect(useUIStore.getState().selectedCreatureId).toBeNull()
  })

  it('ignores clicks on a zero-sized canvas', () => {
    render(<WorldMapModal />)
    const canvas = screen.getByLabelText(/Terrain, creatures and camera position/)
    const before = { ...worldRef.current.camera }
    fireEvent.click(canvas, { clientX: 10, clientY: 10 })
    expect(worldRef.current.camera).toEqual(before)
  })

  it('closes from the button, the overlay and Escape', () => {
    const { container } = render(<WorldMapModal />)
    fireEvent.click(screen.getByRole('button', { name: 'Close World Map' }))
    expect(useUIStore.getState().isWorldMapOpen).toBe(false)

    act(() => { useUIStore.setState({ isWorldMapOpen: true }) })
    fireEvent.click(container.querySelector('.world-map-overlay') as HTMLElement)
    expect(useUIStore.getState().isWorldMapOpen).toBe(false)

    act(() => { useUIStore.setState({ isWorldMapOpen: true }) })
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(useUIStore.getState().isWorldMapOpen).toBe(false)
  })

  it('does not close when the dialog itself is clicked', () => {
    render(<WorldMapModal />)
    fireEvent.click(screen.getByRole('dialog', { name: 'World map' }))
    expect(useUIStore.getState().isWorldMapOpen).toBe(true)
  })
})
