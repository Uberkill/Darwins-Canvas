import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PhotoModeBar } from './PhotoModeBar'
import { useUIStore } from '../store/useUIStore'
import { useEngineStore } from '../store/useEngineStore'
import { worldRef } from '../engine/worldRef'
import { drawPostcard, canvasToBlob, shareOrDownloadPostcard } from '../utils/postcard'

vi.mock('../utils/postcard', () => ({
  drawPostcard: vi.fn(),
  canvasToBlob: vi.fn(),
  shareOrDownloadPostcard: vi.fn(),
}))

vi.mock('../engine/audioEngine', () => ({ audio: { playUIPop: vi.fn() } }))

describe('PhotoModeBar', () => {
  const canvas = document.createElement('canvas')
  const canvasRef = { current: canvas } as React.RefObject<HTMLCanvasElement | null>

  beforeEach(() => {
    vi.clearAllMocks()
    useUIStore.setState({ isPhotoMode: true, isPauseMenuOpen: false })
    useEngineStore.setState({
      timeScale: 1, previousTimeScale: 1, activeSaveSlot: null, pendingMapName: null,
    })
    vi.mocked(drawPostcard).mockReturnValue({} as HTMLCanvasElement)
    vi.mocked(canvasToBlob).mockResolvedValue(new Blob(['png']))
    vi.mocked(shareOrDownloadPostcard).mockResolvedValue(undefined)
  })

  afterEach(() => {
    useUIStore.setState({ isPhotoMode: false })
  })

  it('pauses on mount and resumes the previous speed on exit', () => {
    const { unmount } = render(<PhotoModeBar canvasRef={canvasRef} />)
    expect(useEngineStore.getState().timeScale).toBe(0)

    unmount()

    expect(useEngineStore.getState().timeScale).toBe(1)
  })

  it('stays paused on exit when the world was already paused', () => {
    useEngineStore.setState({ timeScale: 0, previousTimeScale: 2 })
    const { unmount } = render(<PhotoModeBar canvasRef={canvasRef} />)

    unmount()

    expect(useEngineStore.getState().timeScale).toBe(0)
  })

  it('captures with the caption as the postcard title', async () => {
    render(<PhotoModeBar canvasRef={canvasRef} />)
    fireEvent.change(screen.getByLabelText('Photo caption'), { target: { value: 'The first war' } })

    fireEvent.click(screen.getByRole('button', { name: /Capture/ }))

    await waitFor(() => expect(shareOrDownloadPostcard).toHaveBeenCalled())
    expect(drawPostcard).toHaveBeenCalledWith(canvas, worldRef.current, 'The first war')
    expect(shareOrDownloadPostcard).toHaveBeenCalledWith(
      expect.any(Blob), 'darwins-canvas-photo.png', "Darwin's Canvas photo",
    )
  })

  it('falls back to the default title for a blank caption', async () => {
    render(<PhotoModeBar canvasRef={canvasRef} />)
    fireEvent.change(screen.getByLabelText('Photo caption'), { target: { value: '   ' } })

    fireEvent.click(screen.getByRole('button', { name: /Capture/ }))

    await waitFor(() =>
      expect(drawPostcard).toHaveBeenCalledWith(canvas, worldRef.current, "Darwin's Canvas"),
    )
  })

  it('defaults the caption from the active save slot', () => {
    useEngineStore.setState({ activeSaveSlot: 'slot_2' })
    render(<PhotoModeBar canvasRef={canvasRef} />)
    expect(screen.getByLabelText('Photo caption')).toHaveValue('Ecosystem 2')
  })

  it('does nothing without a canvas', async () => {
    render(<PhotoModeBar canvasRef={{ current: null }} />)

    fireEvent.click(screen.getByRole('button', { name: /Capture/ }))
    await Promise.resolve()

    expect(drawPostcard).not.toHaveBeenCalled()
  })

  it('does not share a photo that cannot be encoded', async () => {
    vi.mocked(canvasToBlob).mockResolvedValue(null)
    render(<PhotoModeBar canvasRef={canvasRef} />)

    fireEvent.click(screen.getByRole('button', { name: /Capture/ }))

    await waitFor(() => expect(canvasToBlob).toHaveBeenCalled())
    expect(shareOrDownloadPostcard).not.toHaveBeenCalled()
  })

  it('logs a failed capture', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(drawPostcard).mockImplementation(() => { throw new Error('boom') })
    render(<PhotoModeBar canvasRef={canvasRef} />)

    fireEvent.click(screen.getByRole('button', { name: /Capture/ }))

    await waitFor(() =>
      expect(error).toHaveBeenCalledWith('Photo capture failed:', expect.any(Error)),
    )
    error.mockRestore()
  })

  it('exits on Escape', () => {
    render(<PhotoModeBar canvasRef={canvasRef} />)

    fireEvent.keyDown(window, { key: 'Escape' })

    expect(useUIStore.getState().isPhotoMode).toBe(false)
  })
})
