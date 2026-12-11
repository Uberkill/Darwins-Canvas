import { render, screen, fireEvent, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { EvolutionPrompt } from './EvolutionPrompt'
import { findEvolutionCandidate } from '../utils/evolutionUtils'
import { worldRef } from '../engine/worldRef'
import { createMockWorld, createMockCreature } from '../test/factories'

vi.mock('./EvolutionModal', () => ({
  EvolutionModal: ({ creatureId, onClose }: { creatureId: string; onClose: () => void }) => (
    <div data-testid="evolution-modal">
      {creatureId}
      <button onClick={onClose}>close-lab</button>
    </div>
  ),
}))

describe('findEvolutionCandidate', () => {
  it('returns the first living, unevolved apex creature', () => {
    const creature = createMockCreature({ id: 'apex', level: 10 })
    const world = createMockWorld({ creatures: [creature] })

    expect(findEvolutionCandidate(world)?.id).toBe('apex')
  })

  it('ignores low-level, dead and already-evolved creatures', () => {
    const world = createMockWorld({
      creatures: [
        createMockCreature({ id: 'low', level: 9 }),
        createMockCreature({ id: 'dead', level: 10, health: 0 }),
        createMockCreature({ id: 'done', level: 10, hasEvolved: true }),
      ],
    })

    expect(findEvolutionCandidate(world)).toBeNull()
  })
})

describe('EvolutionPrompt', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  const tick = () => act(() => { vi.advanceTimersByTime(1000) })

  it('stays silent without a candidate', () => {
    worldRef.current = createMockWorld({ creatures: [createMockCreature({ level: 3 })] })
    const { container } = render(<EvolutionPrompt />)

    tick()

    expect(container).toBeEmptyDOMElement()
  })

  it('announces an apex creature and opens the lab', () => {
    worldRef.current = createMockWorld({ creatures: [createMockCreature({ id: 'apex', name: 'Chunky', level: 10 })] })
    render(<EvolutionPrompt />)

    expect(screen.getByRole('status')).toHaveTextContent('Chunky has reached the apex!')

    fireEvent.click(screen.getByRole('button', { name: 'Evolve' }))

    expect(screen.getByTestId('evolution-modal')).toHaveTextContent('apex')
  })

  it('re-appears for another creature after the lab closes', () => {
    worldRef.current = createMockWorld({ creatures: [createMockCreature({ id: 'apex', level: 10 })] })
    render(<EvolutionPrompt />)
    fireEvent.click(screen.getByRole('button', { name: 'Evolve' }))

    fireEvent.click(screen.getByText('close-lab'))
    worldRef.current.creatures = []
    tick()

    expect(screen.queryByTestId('evolution-modal')).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('picks up a creature that reaches the apex later', () => {
    const creature = createMockCreature({ id: 'late', name: 'Late', level: 9 })
    worldRef.current = createMockWorld({ creatures: [creature] })
    render(<EvolutionPrompt />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    act(() => { creature.level = 10 })
    tick()

    expect(screen.getByRole('status')).toHaveTextContent('Late has reached the apex!')
  })
})
