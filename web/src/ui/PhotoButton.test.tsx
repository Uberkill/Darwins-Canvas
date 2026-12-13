import { render, screen, fireEvent } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PhotoButton } from './PhotoButton'
import { useUIStore } from '../store/useUIStore'
import { audio } from '../engine/audioEngine'

vi.mock('../engine/audioEngine', () => ({ audio: { playUIClick: vi.fn() } }))

describe('PhotoButton', () => {
  beforeEach(() => {
    useUIStore.setState({ isPhotoMode: false, isPauseMenuOpen: false })
    vi.mocked(audio.playUIClick).mockReset()
  })

  it('opens photo mode from the scene', () => {
    render(<PhotoButton />)

    fireEvent.click(screen.getByRole('button', { name: 'Open Photo Mode' }))

    expect(useUIStore.getState().isPhotoMode).toBe(true)
    expect(audio.playUIClick).toHaveBeenCalled()
    useUIStore.setState({ isPhotoMode: false })
  })
})
