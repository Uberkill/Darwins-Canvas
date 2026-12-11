import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { countInk, compositeEvolution } from '../utils/evolutionUtils'
import { EvolutionModal } from './EvolutionModal'
import { worldRef } from '../engine/worldRef'
import { createMockWorld, createMockCreature } from '../test/factories'
import { stubCanvasContext, stubImageLoader } from '../test/fakeCanvas'
import { bakeCreatureSprites } from '../renderer/baker'
import { releaseImage } from '../renderer/imageCache'
import type { DrawingCanvasHandle } from '../hooks/useDrawingCanvas'

const drawingMock = vi.hoisted(() => ({ handle: null as unknown as DrawingCanvasHandle }))

vi.mock('../hooks/useDrawingCanvas', () => ({ useDrawingCanvas: () => drawingMock.handle }))
vi.mock('../renderer/baker', () => ({ bakeCreatureSprites: vi.fn() }))
vi.mock('../renderer/imageCache', () => ({ releaseImage: vi.fn() }))

describe('countInk', () => {
  it('counts pixels with any alpha', () => {
    const data = new Uint8ClampedArray(16) // 4 pixels
    data[3] = 255
    data[11] = 1
    const ctx = { getImageData: () => ({ data }) } as unknown as CanvasRenderingContext2D

    expect(countInk(ctx, 2)).toBe(2)
  })
})

describe('compositeEvolution', () => {
  beforeEach(() => {
    stubImageLoader(64, 64)
    stubCanvasContext()
  })

  it('flattens the body and the upgrade layer', async () => {
    const drawing = document.createElement('canvas')

    await expect(compositeEvolution('data:base', drawing)).resolves.toBe('data:image/png;base64,baked')
  })

  it('rejects when the body image cannot decode', async () => {
    vi.stubGlobal('Image', class {
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      set src(_value: string) { queueMicrotask(() => this.onerror?.()) }
    })

    await expect(compositeEvolution('broken', document.createElement('canvas'))).rejects.toThrow('Could not decode')
    vi.unstubAllGlobals()
  })
})

describe('EvolutionModal', () => {
  let drawingCanvas: HTMLCanvasElement
  let drawingCtx: CanvasRenderingContext2D

  beforeEach(() => {
    vi.clearAllMocks()
    drawingCtx = stubCanvasContext() as CanvasRenderingContext2D
    drawingCanvas = document.createElement('canvas')
    drawingCanvas.width = 1024
    drawingCanvas.height = 1024
    drawingMock.handle = {
      canvasRef: { current: drawingCanvas },
      onPointerDown: vi.fn(),
      onPointerMove: vi.fn(),
      onPointerUp: vi.fn(),
      canUndo: false,
      undo: vi.fn(),
    } as unknown as DrawingCanvasHandle

    worldRef.current = createMockWorld({
      creatures: [createMockCreature({ id: 'evo', name: 'Chunky', drawingData: 'data:base' })],
    })
    vi.mocked(bakeCreatureSprites).mockResolvedValue({ IDLE: 'i', SLEEPING: 's', EATING: 'e', FIGHTING: 'f' })
  })

  const renderLab = () => render(<EvolutionModal creatureId="evo" onClose={vi.fn()} />)

  it('renders nothing when the creature is gone', () => {
    const { container } = render(<EvolutionModal creatureId="missing" onClose={vi.fn()} />)

    expect(container).toBeEmptyDOMElement()
  })

  it('shows the locked body and a fresh layer, saving disabled until drawn', () => {
    renderLab()

    expect(screen.getByRole('dialog', { name: 'Evolution lab' })).toBeInTheDocument()
    expect(document.querySelector('.evolution-base')).toHaveAttribute('src', 'data:base')
    expect(screen.getByRole('button', { name: 'Evolve' })).toBeDisabled()
  })

  it('counts ink when a stroke ends and enables saving', () => {
    const data = new Uint8ClampedArray(16)
    data[3] = 255 // one painted pixel
    ;(drawingCtx.getImageData as any).mockReturnValue({ data })
    renderLab()

    fireEvent.pointerUp(document.querySelector('.evolution-layer')!)

    expect(drawingMock.handle.onPointerUp).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Evolve' })).toBeEnabled()
  })

  it('blocks saving over the ink budget', () => {
    const data = new Uint8ClampedArray(6002 * 4).fill(255) // every pixel painted
    ;(drawingCtx.getImageData as any).mockReturnValue({ data })
    renderLab()

    fireEvent.pointerUp(document.querySelector('.evolution-layer')!)

    expect(screen.getByRole('alert')).toHaveTextContent(/Too much ink/)
    expect(screen.getByRole('button', { name: 'Evolve' })).toBeDisabled()
  })

  it('evolves the creature: new body, baked sprites, marked and released', async () => {
    stubImageLoader(64, 64)
    const data = new Uint8ClampedArray(16)
    data[3] = 255
    ;(drawingCtx.getImageData as any).mockReturnValue({ data })
    const onClose = vi.fn()
    render(<EvolutionModal creatureId="evo" onClose={onClose} />)
    fireEvent.pointerUp(document.querySelector('.evolution-layer')!)

    fireEvent.click(screen.getByRole('button', { name: 'Evolve' }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    const creature = worldRef.current.creatures[0]
    expect(creature.drawingData).toBe('data:image/png;base64,baked')
    expect(creature.bakedSprites).toEqual({ IDLE: 'i', SLEEPING: 's', EATING: 'e', FIGHTING: 'f' })
    expect(creature.hasEvolved).toBe(true)
    expect(releaseImage).toHaveBeenCalledWith('evo')
  })

  it('logs a baking failure and stays open', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    stubImageLoader(64, 64)
    vi.mocked(bakeCreatureSprites).mockRejectedValue(new Error('decode'))
    const data = new Uint8ClampedArray(16)
    data[3] = 255
    ;(drawingCtx.getImageData as any).mockReturnValue({ data })
    const onClose = vi.fn()
    render(<EvolutionModal creatureId="evo" onClose={onClose} />)
    fireEvent.pointerUp(document.querySelector('.evolution-layer')!)

    fireEvent.click(screen.getByRole('button', { name: 'Evolve' }))

    await waitFor(() => expect(error).toHaveBeenCalled())
    expect(onClose).not.toHaveBeenCalled()
    expect(worldRef.current.creatures[0].hasEvolved).toBeUndefined()
    error.mockRestore()
  })

  it('undoes strokes and cancels out', () => {
    drawingMock.handle.canUndo = true
    const onClose = vi.fn()
    render(<EvolutionModal creatureId="evo" onClose={onClose} />)

    fireEvent.click(screen.getByRole('button', { name: /Undo/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(drawingMock.handle.undo).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })
})
