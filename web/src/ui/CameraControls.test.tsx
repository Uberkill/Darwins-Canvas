import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, beforeEach } from 'vitest'
import { CameraControls } from './CameraControls'
import { worldRef } from '../engine/worldRef'
import { createMockWorld } from '../test/factories'
import { useUIStore } from '../store/useUIStore'
import { CAMERA_TILT } from '../constants'

describe('CameraControls', () => {
  beforeEach(() => {
    worldRef.current = createMockWorld({
      worldWidth: 2000,
      worldHeight: 1000,
      camera: { x: 0, y: 0, zoom: 1 },
    })
    useUIStore.setState({ cameraMode: 'FREE', targetZoom: 1, selectedCreatureId: null })
  })

  it('shows the zoom as a percentage', () => {
    useUIStore.setState({ targetZoom: 2 })
    render(<CameraControls />)

    expect(screen.getByText('200%')).toBeInTheDocument()
  })

  it('zooms in, capped at 4x', () => {
    render(<CameraControls />)

    fireEvent.click(screen.getByRole('button', { name: 'Zoom In' }))
    expect(useUIStore.getState().targetZoom).toBe(1.5)

    for (let i = 0; i < 10; i++) fireEvent.click(screen.getByRole('button', { name: 'Zoom In' }))
    expect(useUIStore.getState().targetZoom).toBe(4)
  })

  it('zooms out by half a step', () => {
    useUIStore.setState({ targetZoom: 4 })
    render(<CameraControls />)

    fireEvent.click(screen.getByRole('button', { name: 'Zoom Out' }))

    expect(useUIStore.getState().targetZoom).toBe(3.5)
  })

  it('never zooms out past the world fitting the screen', () => {
    useUIStore.setState({ targetZoom: 1 })
    render(<CameraControls />)

    fireEvent.click(screen.getByRole('button', { name: 'Zoom Out' }))

    const minZoom = Math.max(window.innerWidth / 2000, window.innerHeight / (1000 * CAMERA_TILT))
    expect(useUIStore.getState().targetZoom).toBeGreaterThanOrEqual(minZoom)
  })

  it('re-centers the view on the floor centre', () => {
    render(<CameraControls />)

    fireEvent.click(screen.getByRole('button', { name: 'Re-center View' }))

    expect(worldRef.current.camera.x).toBe(1000)
    expect(worldRef.current.camera.y).toBe((1000 * CAMERA_TILT) / 2)
    expect(useUIStore.getState().targetZoom).toBeCloseTo(1 / CAMERA_TILT)
  })

  it('stops tracking and clears the selection', () => {
    useUIStore.setState({ cameraMode: 'TRACKING', selectedCreatureId: 'c1' })
    render(<CameraControls />)

    fireEvent.click(screen.getByRole('button', { name: 'Stop Tracking' }))

    expect(useUIStore.getState().cameraMode).toBe('FREE')
    expect(useUIStore.getState().selectedCreatureId).toBeNull()
  })
})
