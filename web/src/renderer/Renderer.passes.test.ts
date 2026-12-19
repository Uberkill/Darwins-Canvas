import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const passes = vi.hoisted(() => ({
  lighting: [] as any[],
  atmosphere: [] as any[],
  terrain: [] as any[],
  dust: [] as any[],
}))

vi.mock('./drawCreature', () => ({
  drawCreature: vi.fn(),
  drawCreatureShadow: vi.fn(),
  drawTrackingMarker: vi.fn(),
  drawClanRing: vi.fn(),
}))
vi.mock('./drawPlant', () => ({ drawPlant: vi.fn() }))
vi.mock('./drawStructure', () => ({ drawStructure: vi.fn() }))
vi.mock('./drawEffects', () => ({ drawEffects: vi.fn() }))
vi.mock('./drawEnvironment', () => ({ drawEnvironment: vi.fn() }))
vi.mock('./lightingPass', () => ({
  LightingPass: class {
    resize = vi.fn()
    draw = vi.fn()
    dispose = vi.fn()
    constructor() { passes.lighting.push(this) }
  },
}))
vi.mock('./terrainBaker', () => ({
  TerrainBaker: class {
    baked = true
    bake = vi.fn()
    drawTo = vi.fn()
    dispose = vi.fn()
    constructor() { passes.terrain.push(this) }
  },
}))
vi.mock('./dust', () => ({
  DustField: class {
    draw = vi.fn()
    dispose = vi.fn()
    constructor() { passes.dust.push(this) }
  },
}))
vi.mock('./eventAtmosphere', () => ({
  EventAtmosphere: class {
    shake = { x: 0, y: 0 }
    update = vi.fn()
    draw = vi.fn()
    constructor() { passes.atmosphere.push(this) }
  },
}))

import { GameRenderer } from './Renderer'
import { stubCanvasContext, createFakeContext } from '../test/fakeCanvas'
import { createMockWorld, createMockCreature, createMockPlant } from '../test/factories'
import { drawCreature, drawClanRing, drawTrackingMarker } from './drawCreature'
import { drawPlant } from './drawPlant'
import { drawStructure } from './drawStructure'
import { drawEffects } from './drawEffects'
import { useEngineStore } from '../store/useEngineStore'
import { useTrackingStore } from '../features/tracking/useTrackingStore'
import { CAMERA_TILT } from '../constants'

describe('GameRenderer passes', () => {
  let ctx: CanvasRenderingContext2D
  let canvas: HTMLCanvasElement
  let renderer: GameRenderer
  let motionListeners: Array<(event: { matches: boolean }) => void>
  let removeMotionListener: ReturnType<typeof vi.fn>

  beforeEach(() => {
    passes.lighting.length = 0
    passes.atmosphere.length = 0
    passes.terrain.length = 0
    passes.dust.length = 0
    vi.clearAllMocks()
    ctx = createFakeContext()
    stubCanvasContext(ctx)
    canvas = document.createElement('canvas')

    motionListeners = []
    removeMotionListener = vi.fn()
    vi.stubGlobal('matchMedia', vi.fn(() => ({
      matches: false,
      addEventListener: (_: string, cb: (event: { matches: boolean }) => void) => motionListeners.push(cb),
      removeEventListener: removeMotionListener,
    })))

    renderer = new GameRenderer(canvas)
    renderer.resize(800, 600)
    useTrackingStore.setState({ trackedIds: new Set() })
    useEngineStore.setState({ pendingCreature: null })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  const world = (over: Record<string, unknown> = {}) => createMockWorld({
    camera: { x: 400, y: 300, zoom: 1 },
    ...over,
  })

  it('skips entities outside the view', () => {
    renderer.draw(world({
      creatures: [createMockCreature({ id: 'near', x: 400, y: 300 }), createMockCreature({ id: 'far', x: 1_000_000, y: 1_000_000 })],
      plants: [createMockPlant({ id: 'pnear', x: 400, y: 300 }), createMockPlant({ id: 'pfar', x: 1_000_000, y: 1_000_000 })],
    }))

    expect(drawCreature).toHaveBeenCalledTimes(1)
    expect((drawCreature as any).mock.calls[0][1].id).toBe('near')
    expect(drawPlant).toHaveBeenCalledTimes(1)
    expect((drawPlant as any).mock.calls[0][1].id).toBe('pnear')
  })

  it('sorts entities back to front and releases stale buffer entries', () => {
    renderer.draw(world({ creatures: [createMockCreature({ id: 'front', x: 400, y: 500 }), createMockCreature({ id: 'back', x: 400, y: 100 })] }))
    const order = (drawCreature as any).mock.calls.map((call: any[]) => call[1].id)
    expect(order).toEqual(['back', 'front'])

    // Second, emptier frame nulls the old entries and stops at the first clean slot.
    renderer.draw(world({ creatures: [] }))
    expect(drawCreature).toHaveBeenCalledTimes(2)
  })

  it('draws structures in the depth-sorted pass', () => {
    const structure = {
      id: 's1', type: 'NEST' as const, x: 400, y: 300, clanId: 'clan-a',
      health: 120, maxHealth: 120, progress: 1, wood: 4,
    }
    const clan = { id: 'clan-a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0 }
    renderer.draw(world({ creatures: [], plants: [], structures: [structure], clans: [clan] }))

    expect(drawStructure).toHaveBeenCalledTimes(1)
    expect((drawStructure as any).mock.calls[0][1].id).toBe('s1')
    // The settlement's territory is washed onto the ground beneath it.
    expect(ctx.ellipse).toHaveBeenCalledWith(400, 300, expect.any(Number), expect.any(Number), 0, 0, Math.PI * 2)
  })

  it('rings contested territory with a dashed warning', () => {
    const nest = (id: string, clanId: string, x: number) => ({
      id, type: 'NEST' as const, x, y: 300, clanId,
      health: 120, maxHealth: 120, progress: 1, wood: 4,
    })
    const clans = [
      { id: 'clan-a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0 },
      { id: 'clan-b', name: 'Moss Folk', color: '#00D8A1', foundedAt: 0 },
    ]

    renderer.draw(world({ creatures: [], plants: [], structures: [nest('s1', 'clan-a', 400), nest('s2', 'clan-b', 500)], clans }))

    expect(ctx.setLineDash).toHaveBeenCalledWith([expect.any(Number), expect.any(Number)])
  })

  it('marks creatures that are working', () => {
    const creature = createMockCreature({ id: 'w1', x: 400, y: 300 })
    const worldWithOrder = world({ creatures: [creature] })
    worldWithOrder.scratchpad.workOrders = new Map([['w1', {
      structureId: 's1', phase: 'BUILD', resource: 'WOOD',
      gatherX: 0, gatherY: 0, timer: 0, carried: 0, fromStockpile: false,
    }]])

    renderer.draw(worldWithOrder)

    expect(ctx.arc).toHaveBeenCalled()
  })

  it('draws clan rings only when zoomed in', () => {
    const clan = { id: 'clan-a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0 }
    const creature = createMockCreature({ id: 'c1', x: 400, y: 300, clanId: 'clan-a' })

    renderer.draw(world({ creatures: [creature], clans: [clan], camera: { x: 400, y: 300, zoom: 1 } }))
    expect(drawClanRing).not.toHaveBeenCalled()

    renderer.draw(world({ creatures: [creature], clans: [clan], camera: { x: 400, y: 300, zoom: 2 } }))
    expect(drawClanRing).toHaveBeenCalledWith(expect.anything(), creature, '#FF6B9E', expect.any(Number))
  })

  it('rebakes the terrain when it changed', () => {
    renderer.draw(world({ flags: { terrainChanged: true, boundsChanged: false } }))

    expect(passes.terrain[0].bake).toHaveBeenCalled()
  })

  it('draws the lure ring', () => {
    renderer.draw(world({ activeLure: { x: 400, y: 300, timer: 1 } }))

    expect(ctx.arc).toHaveBeenCalledWith(0, 0, 10, 0, Math.PI * 2)
  })

  it('draws a health bar for damaged and hovered creatures only', () => {
    renderer.draw(world({ creatures: [
      createMockCreature({ id: 'hurt', x: 400, y: 300, health: 40, maxHealth: 100 }),
      createMockCreature({ id: 'healthy', x: 500, y: 300 }),
    ] }))

    // One bar, for the damaged creature: background plus the fill.
    expect(ctx.rect).toHaveBeenCalledTimes(2)
  })

  it('uses roundRect for the bar when the browser has it', () => {
    (ctx as any).roundRect = vi.fn()
    renderer.draw(world({ creatures: [createMockCreature({ id: 'hurt', x: 400, y: 300, health: 20, maxHealth: 100 })] }))

    expect((ctx as any).roundRect).toHaveBeenCalled()
  })

  it('draws tracking markers for tracked creatures only', () => {
    useTrackingStore.setState({ trackedIds: new Set(['tracked']) })
    renderer.draw(world({
      creatures: [createMockCreature({ id: 'tracked', x: 400, y: 300 }), createMockCreature({ id: 'other', x: 450, y: 300 })],
      plants: [createMockPlant({ id: 'tracked-plant', x: 400, y: 300 })],
    }))

    expect(drawTrackingMarker).toHaveBeenCalledTimes(1)
    expect((drawTrackingMarker as any).mock.calls[0][1].id).toBe('tracked')
  })

  it('draws the pending creature ghost and caches its image', () => {
    class GhostImage {
      complete = true
      src = ''
    }
    vi.stubGlobal('Image', GhostImage)
    useEngineStore.setState({ pendingCreature: { drawingData: 'data:ghost', size: 'LARGE' } as any })
    const w = world({ mouseX: 100, mouseY: 50 })

    renderer.draw(w)
    renderer.draw(w)

    expect(ctx.translate).toHaveBeenCalledWith(100, 50 * CAMERA_TILT)
    expect(ctx.drawImage).toHaveBeenCalledWith(expect.any(GhostImage), expect.any(Number), expect.any(Number), expect.any(Number), expect.any(Number))
  })

  it('draws the visual effects when present', () => {
    const effects = [{ id: 'e', type: 'HEAL', x: 1, y: 2, timer: 1, maxTimer: 1, seed: 1 }]
    renderer.draw(world({ visualEffects: effects }))

    expect(drawEffects).toHaveBeenCalledWith(ctx, effects)
  })

  it('runs the lighting pass only at night', () => {
    renderer.draw(world({ timeOfDay: 0.1 }))
    expect(passes.lighting[0].draw).not.toHaveBeenCalled()

    renderer.draw(world({ timeOfDay: 0.7 }))
    expect(passes.lighting[0].draw).toHaveBeenCalled()
  })

  it('honours prefers-reduced-motion for the shake', () => {
    passes.atmosphere[0].shake = { x: 100, y: 50 }

    renderer.draw(world())
    expect(ctx.translate).toHaveBeenCalledWith(400 + 100, 300 + 50)

    motionListeners.forEach((cb) => cb({ matches: true }))
    renderer.draw(world())
    expect(ctx.translate).toHaveBeenCalledWith(400, 300)
  })

  it('releases the motion listener on dispose', () => {
    renderer.dispose()

    expect(removeMotionListener).toHaveBeenCalled()
    expect(passes.lighting[0].dispose).toHaveBeenCalled()
    expect(passes.terrain[0].dispose).toHaveBeenCalled()
    expect(passes.dust[0].dispose).toHaveBeenCalled()
  })

  it('throws without a 2D context', () => {
    (canvas.getContext as any).mockReturnValueOnce(null)

    expect(() => new GameRenderer(canvas)).toThrow('Could not get 2D context')
  })
})
