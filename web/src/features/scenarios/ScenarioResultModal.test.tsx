import { render, screen, fireEvent, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ScenarioResultModal } from './ScenarioResultModal'
import { useScenarioStore } from './useScenarioStore'
import { audio } from '../../engine/audioEngine'
import type { Scenario } from './scenarioTypes'

vi.mock('../../engine/audioEngine', () => ({ audio: { playUIClick: vi.fn() } }))

const scenario: Scenario = {
  id: 'test',
  scoreKey: 'test',
  name: 'Test Expedition',
  tagline: '',
  icon: 'Sun',
  setup: { mapType: 'pangaea', mapSize: 1, starters: [], immigration: false },
  rules: { objective: '', win: [], fail: [], score: () => 42 },
}

describe('ScenarioResultModal', () => {
  beforeEach(() => {
    useScenarioStore.setState({ activeScenario: null, status: null, resultScore: null, best: {} })
    vi.clearAllMocks()
  })

  it('renders nothing without a finished scenario', () => {
    const { container } = render(<ScenarioResultModal />)
    expect(container).toBeEmptyDOMElement()

    useScenarioStore.setState({ activeScenario: scenario, status: 'running' })
    const running = render(<ScenarioResultModal />)
    expect(running.container).toBeEmptyDOMElement()
  })

  it('celebrates a win with a new best score', () => {
    useScenarioStore.setState({ activeScenario: scenario, status: 'won', resultScore: 42, best: { test: 42 } })
    render(<ScenarioResultModal />)

    expect(screen.getByRole('dialog', { name: 'Expedition complete' })).toBeInTheDocument()
    expect(screen.getByText('Expedition Complete!')).toBeInTheDocument()
    expect(screen.getByText(/New Best!/)).toBeInTheDocument()
  })

  it('shows the previous best when it is higher', () => {
    useScenarioStore.setState({ activeScenario: scenario, status: 'won', resultScore: 10, best: { test: 42 } })
    render(<ScenarioResultModal />)

    expect(screen.getByText(/Best 42/)).toBeInTheDocument()
  })

  it('shows a bare score when there is no record yet', () => {
    useScenarioStore.setState({ activeScenario: scenario, status: 'won', resultScore: 7, best: {} })
    render(<ScenarioResultModal />)

    expect(screen.getByText('Score 7')).toBeInTheDocument()
  })

  it('reports a loss without a score', () => {
    useScenarioStore.setState({ activeScenario: scenario, status: 'lost', resultScore: null })
    render(<ScenarioResultModal />)

    expect(screen.getByRole('dialog', { name: 'Expedition failed' })).toBeInTheDocument()
    expect(screen.getByText('Expedition Failed')).toBeInTheDocument()
    expect(screen.getByText('The ecosystem could not hold.')).toBeInTheDocument()
  })

  it('keeps watching or returns to the title', () => {
    const stop = vi.fn()
    useScenarioStore.setState({ activeScenario: scenario, status: 'won', resultScore: 1, stop })
    const quit = vi.fn()
    window.addEventListener('QUIT_TO_TITLE', quit)
    render(<ScenarioResultModal />)

    fireEvent.click(screen.getByRole('button', { name: 'Keep Watching' }))
    expect(stop).toHaveBeenCalled()
    expect(audio.playUIClick).toHaveBeenCalled()

    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Return to Title' })) })
    expect(quit).toHaveBeenCalled()
    window.removeEventListener('QUIT_TO_TITLE', quit)
  })
})
