import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { GodToolbar } from './GodToolbar'
import { useUIStore } from '../store/useUIStore'
import { useEngineStore } from '../store/useEngineStore'
import { audio } from '../engine/audioEngine'

vi.mock('../engine/audioEngine', () => ({ audio: { playUIClick: vi.fn() } }))

describe('GodToolbar', () => {
  it('renders every tool and activates one on click', () => {
    useUIStore.setState({ activeTool: 'POINTER' })
    const clearQueue = vi.fn()
    useEngineStore.setState({ clearQueue })
    render(<GodToolbar />)

    fireEvent.click(screen.getByRole('button', { name: 'Smite (3)' }))

    expect(audio.playUIClick).toHaveBeenCalled()
    expect(useUIStore.getState().activeTool).toBe('SMITE')
    expect(clearQueue).toHaveBeenCalled()
  })

  it('stops pointer events from reaching the canvas underneath', () => {
    render(<GodToolbar />)
    const toolbar = document.querySelector('.god-toolbar')!
    const parent = vi.fn()
    document.body.addEventListener('pointerdown', parent)
    document.body.addEventListener('pointerup', parent)
    document.body.addEventListener('pointermove', parent)

    fireEvent.pointerDown(toolbar)
    fireEvent.pointerUp(toolbar)
    fireEvent.pointerMove(toolbar)

    expect(parent).not.toHaveBeenCalled()
    document.body.removeEventListener('pointerdown', parent)
    document.body.removeEventListener('pointerup', parent)
    document.body.removeEventListener('pointermove', parent)
  })
})
