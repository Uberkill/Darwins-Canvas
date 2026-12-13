import { render, screen, fireEvent } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SettingsControls } from './SettingsControls'
import { useSettingsStore } from '../../store/useSettingsStore'

vi.mock('../../engine/audioEngine', () => ({
  audio: { setVolumes: vi.fn() },
}))

describe('SettingsControls', () => {
  beforeEach(() => {
    useSettingsStore.setState({
      largeText: false, highContrast: false, reducedMotion: false, colorBlindSafe: false,
      readAloud: false, uiScale: 1.0,
    })
  })

  it('toggles the accessibility modes', () => {
    render(<SettingsControls />)

    const largeText = screen.getByRole('button', { name: 'Large Text' })
    expect(largeText).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(largeText)
    fireEvent.click(screen.getByRole('button', { name: 'Reduced Motion' }))
    fireEvent.click(screen.getByRole('button', { name: 'Colour-Blind Safe' }))

    expect(useSettingsStore.getState().largeText).toBe(true)
    expect(useSettingsStore.getState().reducedMotion).toBe(true)
    expect(useSettingsStore.getState().colorBlindSafe).toBe(true)
    expect(screen.getByRole('button', { name: 'Large Text' })).toHaveAttribute('aria-pressed', 'true')
  })
})
