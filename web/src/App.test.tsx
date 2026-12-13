import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import 'fake-indexeddb/auto'
import App from './App'
import { worldRef } from './engine/worldRef'
import { createMockWorld } from './test/factories'
import { stubCanvasContext } from './test/fakeCanvas'
import { stubRaf } from './test/raf'
import { audio } from './engine/audioEngine'
import { useSettingsStore } from './store/useSettingsStore'

// The PWA register module is virtual (provided by vite-plugin-pwa at build),
// not resolvable under Vitest; its behaviour is covered by the PWA e2e suite.
vi.mock('./ui/components/UpdatePrompt', () => ({ UpdatePrompt: () => null }))

describe('App', () => {
  beforeEach(() => {
    stubCanvasContext()
    stubRaf()
    worldRef.current = createMockWorld()
    vi.stubGlobal('matchMedia', vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  /** Walks the real entry flow: Play, start the world, skip onboarding. */
  const enterWorld = async () => {
    const play = screen.getByRole('button', { name: 'Play' })
    await waitFor(() => expect(play).toBeEnabled())
    fireEvent.click(play)
    const start = await waitFor(() => {
      const btn = document.querySelector('.start-simulation-btn') as HTMLButtonElement | null
      expect(btn).not.toBeNull()
      expect(btn!.disabled).toBe(false)
      return btn!
    }, { timeout: 5000 })
    fireEvent.click(start)
    fireEvent.click(await screen.findByRole('button', { name: /Skip/i }, { timeout: 4000 }))
  }

  it('applies accessibility modes from settings to the app container', () => {
    useSettingsStore.setState({ largeText: true, highContrast: true, reducedMotion: true })
    render(<App />)

    const container = document.querySelector('.app-container')!
    expect(container.classList.contains('a11y-large-text')).toBe(true)
    expect(container.classList.contains('a11y-high-contrast')).toBe(true)
    expect(container.classList.contains('a11y-reduced-motion')).toBe(true)

    useSettingsStore.setState({ largeText: false, highContrast: false, reducedMotion: false })
  })

  it('renders the title screen over the terrarium canvas', () => {
    render(<App />)

    expect(document.querySelector('.title-screen-container')).not.toBeNull()
    expect(screen.getByLabelText('Living terrarium ecosystem')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument()
  })

  it('enters the world and reaches the sandbox HUD', async () => {
    render(<App />)

    await enterWorld()

    // The god toolbar is the sandbox HUD.
    expect(await screen.findByRole('button', { name: /Feed/i }, { timeout: 4000 })).toBeInTheDocument()
  })

  it('plays UI sounds for interactive targets', () => {
    const tick = vi.spyOn(audio, 'playUITick')
    const pop = vi.spyOn(audio, 'playUIPop')
    render(<App />)
    const play = screen.getByRole('button', { name: 'Play' })

    fireEvent.pointerOver(play)
    expect(tick).toHaveBeenCalled()

    fireEvent.pointerDown(play)
    expect(pop).toHaveBeenCalled()

    tick.mockRestore()
    pop.mockRestore()
  })

  it('returns to the title screen on QUIT_TO_TITLE', async () => {
    render(<App />)
    await enterWorld()

    act(() => { window.dispatchEvent(new CustomEvent('QUIT_TO_TITLE')) })

    await waitFor(() => expect(document.querySelector('.title-screen-container')).not.toBeNull())
  })
})
