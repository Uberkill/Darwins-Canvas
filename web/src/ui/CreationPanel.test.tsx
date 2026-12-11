import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { CreationPanel } from './CreationPanel'
import { useUIStore } from '../store/useUIStore'
import { useEngineStore } from '../store/useEngineStore'
import { bakeCreatureSprites } from '../renderer/baker'

vi.mock('../hooks/useDrawingCanvas', () => ({
  useDrawingCanvas: () => {
    const canvas = document.createElement('canvas')
    canvas.width = 4
    canvas.height = 4
    const data = new Uint8ClampedArray(4 * 4 * 4)
    data[3] = 255 // one painted pixel
    canvas.getContext = (() => ({ getImageData: () => ({ data }) })) as any
    return {
      isEmpty: false,
      decals: [],
      canvasRef: { current: canvas },
      exportBase64: () => ({ image: 'data:image/png;base64,', adjustedDecals: [] }),
      clear: vi.fn(),
    }
  },
}))

vi.mock('../renderer/baker', () => ({
  bakeCreatureSprites: vi.fn(),
}))

vi.mock('./CreationTools', () => ({ CreationTools: () => null }))
vi.mock('./CreationCanvas', () => ({ CreationCanvas: () => null }))
vi.mock('./WorldBuilder', () => ({ WorldBuilderTab: () => null }))
vi.mock('./CreationSettings', () => ({
  CreationSettings: (props: { handleRelease: () => void; isBaking: boolean }) => (
    <button onClick={props.handleRelease} disabled={props.isBaking}>
      {props.isBaking ? 'Baking...' : 'Release Creature'}
    </button>
  ),
}))

describe('CreationPanel release', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useUIStore.setState({ isPanelOpen: true })
  })

  it('re-enables Release and keeps the drawing when sprite baking fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    ;(bakeCreatureSprites as any).mockRejectedValue(new Error('decode failed'))

    render(<CreationPanel />)

    fireEvent.click(screen.getByRole('button', { name: 'Release Creature' }))
    expect(screen.getByRole('button', { name: 'Baking...' })).toBeDisabled()

    // The finally block must flip it back - previously it stayed stuck forever.
    expect(await screen.findByRole('button', { name: 'Release Creature' })).toBeEnabled()
    expect(console.error).toHaveBeenCalled()
    // The panel stays open so the drawn creature is not lost.
    expect(useUIStore.getState().isPanelOpen).toBe(true)
  })

  it('queues the creature and closes the panel on release', async () => {
    const baked = { IDLE: 'i', SLEEPING: 's', EATING: 'e', FIGHTING: 'f' }
    ;(bakeCreatureSprites as any).mockResolvedValue(baked)

    render(<CreationPanel />)

    fireEvent.click(screen.getByRole('button', { name: 'Release Creature' }))

    await waitFor(() => expect(useUIStore.getState().isPanelOpen).toBe(false))
    expect(useEngineStore.getState().pendingCreature).toMatchObject({
      diet: 'HERBIVORE', size: 'MEDIUM', movement: 'CRAWLER', bakedSprites: baked,
      name: expect.any(String),
      inkStats: { inkVolume: 1, inkRatio: 1 },
    })
  })
})
