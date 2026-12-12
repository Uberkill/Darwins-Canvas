import { render, screen, fireEvent, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { StatsPanel } from './StatsPanel'
import { useUIStore } from '../store/useUIStore'
import { worldRef } from '../engine/worldRef'
import { createMockWorld } from '../test/factories'
import { gradeForBiodiversity } from '../utils/worldDigest'
import type { EcosystemDataPoint } from '../types'

const point = (over: Partial<EcosystemDataPoint> = {}): EcosystemDataPoint => ({
  time: 0, carnivore: 0, omnivore: 0, herbivore: 0, plant: 0, meat: 0,
  birthsCarn: 0, birthsOmni: 0, birthsHerb: 0,
  starvationCarn: 0, starvationOmni: 0, starvationHerb: 0,
  huntedCarn: 0, huntedOmni: 0, huntedHerb: 0,
  damageCarn: 0, damageOmni: 0, damageHerb: 0,
  caloriesCarn: 0, caloriesOmni: 0, caloriesHerb: 0,
  maxGeneration: 1,
  ...over,
})

const history: EcosystemDataPoint[] = [
  point({ time: 0, herbivore: 1, omnivore: 1, carnivore: 1, plant: 5 }),
  point({
    time: 60, herbivore: 3, omnivore: 2, carnivore: 1, plant: 10, meat: 4,
    birthsCarn: 1, birthsOmni: 1, birthsHerb: 2,
    starvationCarn: 0, starvationOmni: 0, starvationHerb: 1,
    huntedCarn: 0, huntedOmni: 0, huntedHerb: 2,
    maxGeneration: 5, biodiversity: 1.234,
  }),
]

function open(historyPoints: EcosystemDataPoint[] = history) {
  worldRef.current = createMockWorld()
  worldRef.current.analytics.history = historyPoints
  useUIStore.setState({ isStatsOpen: true })
  return render(<StatsPanel />)
}

describe('StatsPanel', () => {
  beforeEach(() => {
    useUIStore.setState({ isStatsOpen: false })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('renders nothing while closed', () => {
    worldRef.current = createMockWorld()
    const { container } = render(<StatsPanel />)

    expect(container).toBeEmptyDOMElement()
  })

  it('shows KPIs and pulse badges from the latest data point', () => {
    open()

    expect(screen.getByRole('dialog', { name: 'Ecosystem analytics' })).toBeInTheDocument()
    expect(screen.getByText('Herbivores').closest('.kpi-card')).toHaveTextContent('3')
    expect(screen.getByText('Omnivores').closest('.kpi-card')).toHaveTextContent('2')
    expect(screen.getByText('Carnivores').closest('.kpi-card')).toHaveTextContent('1')
    expect(screen.getByText('10 Plants')).toBeInTheDocument()
    expect(screen.getByText('4 Meat')).toBeInTheDocument()
    expect(screen.getByText('4/s Births')).toBeInTheDocument()
    expect(screen.getByText('1/s Starved')).toBeInTheDocument()
    expect(screen.getByText('2/s Hunted')).toBeInTheDocument()
    expect(screen.getByText('Gen 5')).toBeInTheDocument()
    expect(screen.getByText(`Grade ${gradeForBiodiversity(1.234)} (1.23)`)).toBeInTheDocument()
  })

  it('shows zeros and no grade without history', () => {
    open([])

    expect(screen.getByText('Herbivores').closest('.kpi-card')).toHaveTextContent('0')
    expect(screen.getByText('Grade -')).toBeInTheDocument()
  })

  it('switches the graph lines with the tabs', () => {
    const { container } = open()
    expect(container.querySelectorAll('.population-svg polyline')).toHaveLength(5)

    fireEvent.click(screen.getByRole('button', { name: 'Births' }))
    expect(container.querySelectorAll('.population-svg polyline')).toHaveLength(3)

    fireEvent.click(screen.getByRole('button', { name: 'Diversity' }))
    expect(container.querySelectorAll('.population-svg polyline')).toHaveLength(1)
  })

  it('polls the world history once per second', () => {
    vi.useFakeTimers()
    open()
    expect(screen.getByText('Herbivores').closest('.kpi-card')).toHaveTextContent('3')

    act(() => {
      worldRef.current.analytics.history.push(point({ time: 120, herbivore: 9 }))
      vi.advanceTimersByTime(1000)
    })

    expect(screen.getByText('Herbivores').closest('.kpi-card')).toHaveTextContent('9')
  })

  it('exports the full history as a CSV download', () => {
    vi.stubGlobal('URL', { ...URL, createObjectURL: vi.fn(() => 'blob:csv'), revokeObjectURL: vi.fn() })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    open()

    fireEvent.click(screen.getByRole('button', { name: /Export CSV/ }))

    expect(URL.createObjectURL).toHaveBeenCalled()
    expect(click).toHaveBeenCalled()
  })

  it('skips the export when there is no history', () => {
    vi.stubGlobal('URL', { ...URL, createObjectURL: vi.fn(() => 'blob:csv'), revokeObjectURL: vi.fn() })
    open([])

    fireEvent.click(screen.getByRole('button', { name: /Export CSV/ }))

    expect(URL.createObjectURL).not.toHaveBeenCalled()
  })

  it('closes from the X button, the overlay and Escape', () => {
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Close Analytics' }))
    expect(useUIStore.getState().isStatsOpen).toBe(false)

    open()
    fireEvent.click(document.querySelector('.stats-panel-overlay') as HTMLElement)
    expect(useUIStore.getState().isStatsOpen).toBe(false)

    open()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(useUIStore.getState().isStatsOpen).toBe(false)
  })

  it('does not close when the dialog itself is clicked', () => {
    open()

    fireEvent.click(screen.getByRole('dialog', { name: 'Ecosystem analytics' }))

    expect(useUIStore.getState().isStatsOpen).toBe(true)
  })

  it('switches every metric tab', () => {
    open()

    for (const name of ['Births', 'Starvations', 'Hunted', 'Calories', 'Diversity', 'Populations']) {
      fireEvent.click(screen.getByRole('button', { name }))
      expect(screen.getByRole('button', { name })).toHaveClass('active')
    }
  })

  it('opens the food web tab in place of the graph', () => {
    const { container } = open()

    fireEvent.click(screen.getByRole('button', { name: 'Food Web' }))

    expect(screen.getByRole('button', { name: 'Food Web' })).toHaveClass('active')
    expect(container.querySelector('.food-web-panel')).not.toBeNull()
    expect(container.querySelector('.graph-container-styled')).toBeNull()
  })

  it('revokes the export URL after the download starts', () => {
    vi.useFakeTimers()
    vi.stubGlobal('URL', { ...URL, createObjectURL: vi.fn(() => 'blob:csv'), revokeObjectURL: vi.fn() })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    open()

    fireEvent.click(screen.getByRole('button', { name: /Export CSV/ }))
    expect(URL.revokeObjectURL).not.toHaveBeenCalled()

    act(() => { vi.advanceTimersByTime(1000) })
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:csv')
  })

  it('passes journal entries to the graph as markers', () => {
    worldRef.current = createMockWorld()
    worldRef.current.analytics.history = history
    worldRef.current.journal = [{ t: 30, type: 'KILL', textKey: 'kill', data: {} }]
    useUIStore.setState({ isStatsOpen: true })
    const { container } = render(<StatsPanel />)

    expect(container.querySelector('.graph-marker')).not.toBeNull()
  })
})
