import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../collection/collectionDB', () => ({
  getScenarioBestScores: vi.fn().mockResolvedValue({}),
  saveScenarioBestScores: vi.fn(),
}))

vi.mock('../../engine/audioEngine', () => ({
  audio: { playUIClick: vi.fn() },
}))

import { ScenarioPicker } from './ScenarioPicker'
import { SCENARIOS } from './scenarioDefinitions'
import { useScenarioStore } from './useScenarioStore'
import { getScenarioBestScores } from '../collection/collectionDB'
import { audio } from '../../engine/audioEngine'
import { CAMPAIGNS } from '../campaigns/campaignDefinitions'
import { useCampaignStore } from '../campaigns/useCampaignStore'

describe('ScenarioPicker', () => {
  beforeEach(() => {
    useScenarioStore.setState({ best: {} })
    useCampaignStore.setState({ completed: [] })
    vi.mocked(getScenarioBestScores).mockResolvedValue({})
    vi.mocked(audio.playUIClick).mockReset()
  })

  it('renders a card for every expedition plus the daily one', () => {
    render(<ScenarioPicker onStart={vi.fn()} />)

    const chapters = CAMPAIGNS.reduce((sum, campaign) => sum + campaign.chapters.length, 0)
    expect(screen.getAllByRole('button')).toHaveLength(SCENARIOS.length + 1 + chapters)
    expect(screen.getByText('Expeditions')).toBeInTheDocument()
    expect(screen.getByText(/Today -/)).toBeInTheDocument()
  })

  it('starts the first campaign chapter', () => {
    const onStart = vi.fn()
    render(<ScenarioPicker onStart={onStart} />)
    const first = CAMPAIGNS[0].chapters[0]

    fireEvent.click(screen.getByText(first.title))

    expect(onStart).toHaveBeenCalledWith(expect.objectContaining({ id: first.id }))
  })

  it('locks later chapters until the previous one is done', () => {
    render(<ScenarioPicker onStart={vi.fn()} />)
    const second = CAMPAIGNS[0].chapters[1]

    expect(screen.getByRole('button', { name: new RegExp(second.title) })).toBeDisabled()
  })

  it('starts the clicked expedition', () => {
    const onStart = vi.fn()
    render(<ScenarioPicker onStart={onStart} />)
    const first = SCENARIOS[0]

    fireEvent.click(screen.getByText(first.name))

    expect(onStart).toHaveBeenCalledWith(expect.objectContaining({ id: first.id }))
    expect(audio.playUIClick).toHaveBeenCalled()
  })

  it('shows the best record when one exists', () => {
    useScenarioStore.setState({ best: { [SCENARIOS[0].scoreKey]: 42 } })
    render(<ScenarioPicker onStart={vi.fn()} />)

    expect(screen.getByText('Best 42')).toBeInTheDocument()
    expect(screen.getAllByText('No record').length).toBeGreaterThan(0)
  })

  it('loads the records from the collection DB on mount', async () => {
    vi.mocked(getScenarioBestScores).mockResolvedValue({ [SCENARIOS[0].scoreKey]: 99 })
    render(<ScenarioPicker onStart={vi.fn()} />)

    await waitFor(() => expect(useScenarioStore.getState().best[SCENARIOS[0].scoreKey]).toBe(99))
  })
})
