import { render, screen, act } from '@testing-library/react'
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { HoverOverlay } from './HoverOverlay'
import { worldRef } from '../engine/worldRef'
import { useSettingsStore } from '../store/useSettingsStore'
import { createMockWorld, createMockCreature } from '../test/factories'
import { stubRaf } from '../test/raf'

describe('HoverOverlay', () => {
  let raf: ReturnType<typeof stubRaf>

  beforeEach(() => {
    raf = stubRaf()
    worldRef.current = createMockWorld({
      creatures: [createMockCreature({ id: 'c1', name: 'Bouncy Bob', intent: 'Looking for food' })],
    })
    useSettingsStore.setState({ uiScale: 1 })
  })

  afterEach(() => {
    act(() => raf.next()?.(0))
  })

  it('renders nothing when no creature is hovered', () => {
    const { container } = render(<HoverOverlay />)
    act(() => raf.next()?.(0))
    expect(container.firstChild).toBeNull()
  })

  it('shows the hovered creature name and intent', () => {
    worldRef.current.hoveredEntityId = 'c1'
    render(<HoverOverlay />)

    act(() => raf.next()?.(0))

    expect(screen.getByText('Bouncy Bob')).toBeInTheDocument()
    expect(screen.getByText('"Looking for food"')).toBeInTheDocument()
  })

  it('hides when the hovered creature disappears', () => {
    worldRef.current.hoveredEntityId = 'c1'
    render(<HoverOverlay />)
    act(() => raf.next()?.(0))
    expect(screen.getByText('Bouncy Bob')).toBeInTheDocument()

    worldRef.current.hoveredEntityId = null
    act(() => raf.next()?.(0))

    expect(screen.queryByText('Bouncy Bob')).toBeNull()
  })
})
