import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { StreakCalendar } from './StreakCalendar'
import { useStreakStore } from './useStreakStore'
import { getDateKey } from '../scenarios/scenarioDefinitions'

describe('StreakCalendar', () => {
  beforeEach(() => {
    useStreakStore.setState({ playedDates: [], streak: 0, best: 0, lastDate: null })
  })

  it('shows the streak and fills played days', () => {
    const today = getDateKey()
    useStreakStore.setState({ playedDates: [today], streak: 3, best: 9 })

    render(<StreakCalendar />)

    expect(screen.getByText('3 day streak')).toBeInTheDocument()
    expect(screen.getByText('Best 9')).toBeInTheDocument()
    expect(screen.getByLabelText(`${today} played`)).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(28)
  })
})
