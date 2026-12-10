import { render, screen, act } from '@testing-library/react'
import { describe, it, expect, beforeEach } from 'vitest'
import { ScenarioHUD } from './ScenarioHUD'
import { useScenarioStore } from './useScenarioStore'
import { worldRef } from '../../engine/worldRef'
import type { Scenario } from './scenarioTypes'

const scenario: Scenario = {
  id: 'test-run',
  scoreKey: 'test-run',
  name: 'Test Expedition',
  tagline: '',
  icon: 'Sun',
  setup: { mapType: 'pangaea', mapSize: 1, starters: [], immigration: false },
  rules: { objective: 'Survive for a minute', win: [], fail: [], score: () => 0 },
}

describe('ScenarioHUD', () => {
  beforeEach(() => {
    useScenarioStore.setState({ activeScenario: null, status: null })
    worldRef.current.totalTime = 0
  })

  it('renders nothing without a running scenario', () => {
    const { container } = render(<ScenarioHUD />)
    expect(container.firstChild).toBeNull()
  })

  it('shows the name, objective and elapsed time', () => {
    worldRef.current.totalTime = 125
    useScenarioStore.setState({ activeScenario: scenario, status: 'running' })

    render(<ScenarioHUD />)

    expect(screen.getByText('Test Expedition')).toBeInTheDocument()
    expect(screen.getByText('Survive for a minute')).toBeInTheDocument()
    expect(screen.getByText('2:05')).toBeInTheDocument()
  })

  it('hides the HUD once the run ends', () => {
    useScenarioStore.setState({ activeScenario: scenario, status: 'running' })
    render(<ScenarioHUD />)

    act(() => useScenarioStore.setState({ status: 'won' }))

    expect(screen.queryByText('Test Expedition')).toBeNull()
  })
})
