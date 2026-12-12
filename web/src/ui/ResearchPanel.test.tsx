import { render, screen, fireEvent } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ResearchPanel } from './ResearchPanel'
import { useRewardsStore } from '../features/rewards/useRewardsStore'
import { useUIStore } from '../store/useUIStore'
import { RESEARCH_NODES } from '../features/research/researchConfig'

const load = vi.fn(async () => {})

describe('ResearchPanel', () => {
  beforeEach(() => {
    useRewardsStore.setState({ points: 0, spent: 0, unlocks: [], loaded: true, load })
    useUIStore.setState({ confirmDialog: null })
    load.mockClear()
  })

  it('renders the tiers and every node', () => {
    render(<ResearchPanel />)
    expect(screen.getByText('Tier 1 - Field Kit')).toBeTruthy()
    expect(screen.getByText('Tier 2 - Specialisation')).toBeTruthy()
    expect(screen.getByText('Tier 3 - Mastery')).toBeTruthy()
    for (const node of RESEARCH_NODES) {
      expect(screen.getByText(node.name)).toBeTruthy()
    }
    expect(load).toHaveBeenCalled()
  })

  it('shows the available balance', () => {
    useRewardsStore.setState({ points: 120, spent: 20 })
    render(<ResearchPanel />)
    expect(screen.getByText('100 RP')).toBeTruthy()
  })

  it('shows a loading state before the rewards arrive', () => {
    useRewardsStore.setState({ loaded: false })
    render(<ResearchPanel />)
    expect(screen.getByText('Loading...')).toBeTruthy()
  })

  it('marks owned nodes and explains locked ones', () => {
    useRewardsStore.setState({ unlocks: ['research:fertile-start'] })
    render(<ResearchPanel />)

    expect(screen.getByText('Researched')).toBeTruthy()
    // Thermal Eye and Tusk Jaw still wait on Field Notebook, which is not owned.
    expect(screen.getAllByText(/Requires Field Notebook/)).toHaveLength(2)
    // Fertile Start is owned, so nothing names it as missing.
    expect(screen.queryByText(/Requires Fertile Start/)).toBeNull()
  })

  it('names the missing prerequisite on every locked node', () => {
    render(<ResearchPanel />)
    expect(screen.getAllByText(/Requires Fertile Start/)).toHaveLength(2)
    expect(screen.getAllByText(/Requires Field Notebook/)).toHaveLength(2)
    expect(screen.getByText(/Requires Deep Thicket/)).toBeTruthy()
  })

  it('disables a node that cannot be afforded', () => {
    render(<ResearchPanel />)
    const button = screen.getByRole('button', { name: /Research Field Notebook for 40 RP/ })
    expect(button).toBeDisabled()
    expect(button).toHaveTextContent('Need 40 RP')
  })

  it('asks to confirm an affordable purchase, then buys it', () => {
    const purchase = vi.fn().mockResolvedValue(true)
    useRewardsStore.setState({ points: 100, purchase })
    render(<ResearchPanel />)

    fireEvent.click(screen.getByRole('button', { name: /Research Fertile Start for 30 RP/ }))
    const dialog = useUIStore.getState().confirmDialog!
    expect(dialog.message).toContain('Fertile Start')
    dialog.onConfirm()

    expect(purchase).toHaveBeenCalledWith('research:fertile-start', 30)
    useUIStore.setState({ confirmDialog: null })
  })
})
