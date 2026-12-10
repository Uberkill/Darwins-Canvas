import { describe, it, expect, beforeEach } from 'vitest'
import { CameraSystem } from './CameraSystem'
import { createMockWorld, createMockCreature } from '../../test/factories'
import { useUIStore } from '../../store/useUIStore'

describe('CameraSystem', () => {
  beforeEach(() => {
    useUIStore.setState({
      cameraMode: 'FREE',
      selectedCreatureId: null,
      targetZoom: 1,
      keys: { up: false, down: false, left: false, right: false },
      panSpeed: 1000,
    })
  })

  it('eases the zoom toward the target', () => {
    const world = createMockWorld({ worldWidth: 2000, worldHeight: 1000 })
    world.camera = { x: 1000, y: 400, zoom: 1 }
    useUIStore.setState({ targetZoom: 2 })

    CameraSystem.update(world, useUIStore.getState(), 1 / 60, 800, 600, 1)

    expect(world.camera.zoom).toBeGreaterThan(1)
    expect(world.camera.zoom).toBeLessThan(2)
  })

  it('tracks the selected creature in both axes', () => {
    const creature = createMockCreature({ id: 'c1', x: 1500, y: 900 })
    const world = createMockWorld({ creatures: [creature], worldWidth: 2000, worldHeight: 1000 })
    world.camera = { x: 1000, y: 200, zoom: 1 }
    useUIStore.setState({ cameraMode: 'TRACKING', selectedCreatureId: 'c1' })

    CameraSystem.update(world, useUIStore.getState(), 0.2, 800, 200, 1)

    expect(world.camera.x).toBeGreaterThan(1000)
    expect(world.camera.y).toBeGreaterThan(200)
    // The tilted floor is only 1000 * 0.4 = 400 tall; the clamp keeps the view on it.
    expect(world.camera.y).toBeLessThanOrEqual(300)
  })

  it('falls back to free mode when the tracked creature is gone', () => {
    const world = createMockWorld()
    useUIStore.setState({ cameraMode: 'TRACKING', selectedCreatureId: 'ghost' })

    CameraSystem.update(world, useUIStore.getState(), 0.1, 800, 600, 1)

    expect(useUIStore.getState().cameraMode).toBe('FREE')
    expect(useUIStore.getState().selectedCreatureId).toBeNull()
  })

  it('pans with the held keys', () => {
    const world = createMockWorld({ worldWidth: 2000, worldHeight: 1000 })
    world.camera = { x: 1000, y: 200, zoom: 1 }
    useUIStore.setState({ keys: { up: true, down: false, left: false, right: false } })

    CameraSystem.update(world, useUIStore.getState(), 0.1, 800, 200, 1)

    expect(world.camera.y).toBe(100) // 200 - 1000 * 0.1
  })

  it('clamps the camera inside the world frustum', () => {
    const world = createMockWorld({ worldWidth: 2000, worldHeight: 1000 })
    world.camera = { x: -9999, y: 9999, zoom: 1 }

    CameraSystem.update(world, useUIStore.getState(), 1 / 60, 800, 200, 1)

    expect(world.camera.x).toBe(400) // visibleW / 2
    expect(world.camera.y).toBe(300) // floor height (400) - visibleH / 2 (100)
  })
})
