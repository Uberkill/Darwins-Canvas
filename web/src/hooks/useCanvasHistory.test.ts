import { renderHook, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useCanvasHistory } from './useCanvasHistory'
import { stubImageLoader } from '../test/fakeCanvas'
import type { Decal } from '../types'

const decals: Decal[] = [{ type: 'EYE', style: 'CARNIVORE_EYE', x: 1, y: 2, scale: 3, rotation: 0 }]

function fakeCanvas(blob: Blob | null = new Blob(['png'])) {
  return {
    width: 32,
    height: 32,
    toBlob: (cb: (b: Blob | null) => void) => { setTimeout(() => cb(blob), 0) },
  } as unknown as HTMLCanvasElement
}

function fakeCtx() {
  return {
    globalCompositeOperation: 'source-over',
    clearRect: vi.fn(),
    drawImage: vi.fn(),
  } as unknown as CanvasRenderingContext2D
}

describe('useCanvasHistory', () => {
  beforeEach(() => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ close: vi.fn() }))
  })

  it('captures asynchronously and restores pixels and decals on undo', async () => {
    const { result } = renderHook(() => useCanvasHistory())
    const canvas = fakeCanvas()
    const ctx = fakeCtx()
    const setDecals = vi.fn()

    act(() => { result.current.saveSnapshot(canvas, decals) })
    expect(result.current.canUndo).toBe(true)

    await act(async () => { await result.current.undo(canvas, ctx, setDecals) })

    expect(ctx.clearRect).toHaveBeenCalled()
    expect(ctx.drawImage).toHaveBeenCalled()
    expect(setDecals).toHaveBeenCalledWith(decals)
    expect(result.current.canUndo).toBe(false)
  })

  it('returns null when the encode produced no blob', async () => {
    const { result } = renderHook(() => useCanvasHistory())
    act(() => { result.current.saveSnapshot(fakeCanvas(null), decals) })

    let snapshot: unknown = 'not-null'
    await act(async () => {
      snapshot = await result.current.undo(fakeCanvas(), fakeCtx(), vi.fn())
    })

    expect(snapshot).toBeNull()
  })

  it('keeps at most 10 steps', async () => {
    const { result } = renderHook(() => useCanvasHistory())
    act(() => {
      for (let i = 0; i < 15; i++) result.current.saveSnapshot(fakeCanvas(), [])
    })

    let undos = 0
    for (let i = 0; i < 12; i++) {
      let snapshot: unknown = null
      await act(async () => { snapshot = await result.current.undo(fakeCanvas(), fakeCtx(), vi.fn()) })
      if (snapshot) undos++
    }
    expect(undos).toBe(10)
  })

  it('decodes through an <img> when createImageBitmap is unavailable', async () => {
    vi.stubGlobal('createImageBitmap', undefined)
    stubImageLoader()
    vi.stubGlobal('URL', { ...URL, createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: vi.fn() })
    const { result } = renderHook(() => useCanvasHistory())
    act(() => { result.current.saveSnapshot(fakeCanvas(), decals) })

    let snapshot: unknown = null
    await act(async () => { snapshot = await result.current.undo(fakeCanvas(), fakeCtx(), vi.fn()) })

    expect(snapshot).not.toBeNull()
    expect(URL.createObjectURL).toHaveBeenCalled()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x')
    vi.unstubAllGlobals()
  })
})
