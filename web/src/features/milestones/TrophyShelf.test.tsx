import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { TrophyShelf } from './TrophyShelf'
import { useMilestoneStore } from './useMilestoneStore'
import { useRewardsStore } from '../rewards/useRewardsStore'
import { MILESTONES } from './milestoneDefinitions'

describe('TrophyShelf', () => {
  beforeEach(() => {
    useMilestoneStore.setState({
      unlocked: new Set(),
      load: vi.fn().mockResolvedValue(undefined),
    })
    useRewardsStore.setState({
      points: 0,
      spent: 0,
      load: vi.fn().mockResolvedValue(undefined),
    })
  })

  it('shows the earned count and the spendable RP', () => {
    useMilestoneStore.setState({ unlocked: new Set([MILESTONES[0].id, MILESTONES[1].id]) })
    useRewardsStore.setState({ points: 100, spent: 40 })

    render(<TrophyShelf />)

    expect(screen.getByText(`2/${MILESTONES.length}`)).toBeInTheDocument()
    expect(screen.getByText('60 RP')).toBeInTheDocument()
  })

  it('opens the album with readable achievement cards', () => {
    useMilestoneStore.setState({ unlocked: new Set([MILESTONES[0].id]) })
    render(<TrophyShelf />)

    fireEvent.click(screen.getByRole('button', { name: 'Open album' }))

    expect(screen.getByText(MILESTONES[0].name)).toBeInTheDocument()
    expect(screen.getByText(MILESTONES[0].description)).toBeInTheDocument()
    expect(screen.getAllByText('???')).toHaveLength(MILESTONES.length - 1)
  })

  it('marks a completed album', () => {
    useMilestoneStore.setState({ unlocked: new Set(MILESTONES.map((milestone) => milestone.id)) })
    render(<TrophyShelf />)

    expect(screen.getByText(/Album complete/)).toBeInTheDocument()
  })

  it('labels unlocked and locked trophies', () => {
    useMilestoneStore.setState({ unlocked: new Set([MILESTONES[0].id]) })

    render(<TrophyShelf />)

    expect(screen.getByTitle(`${MILESTONES[0].name} - ${MILESTONES[0].description}`)).toBeInTheDocument()
    expect(screen.getAllByLabelText('Locked milestone')).toHaveLength(MILESTONES.length - 1)
  })
})
