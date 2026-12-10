import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import 'fake-indexeddb/auto'
import App from './App'
import { worldRef } from './engine/worldRef'
import { createMockWorld } from './test/factories'
import { stubCanvasContext } from './test/fakeCanvas'
import { stubRaf } from './test/raf'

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

  it('renders the title screen over the terrarium canvas', () => {
    render(<App />)

    expect(document.querySelector('.title-screen-container')).not.toBeNull()
    expect(screen.getByLabelText('Living terrarium ecosystem')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument()
  })

  it('enters the world and reaches the sandbox HUD', async () => {
    render(<App />)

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

    // The onboarding overlay opens after the title fade.
    fireEvent.click(await screen.findByRole('button', { name: /Skip/i }, { timeout: 4000 }))

    // The god toolbar is the sandbox HUD.
    expect(await screen.findByRole('button', { name: /Feed/i }, { timeout: 4000 })).toBeInTheDocument()
  })
})
