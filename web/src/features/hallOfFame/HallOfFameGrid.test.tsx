import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { HallOfFameGrid } from './HallOfFameGrid'
import { useHallOfFameStore } from './useHallOfFameStore'
import type { LegendEntry } from './useHallOfFameStore'

const entry: LegendEntry = {
  id: 'c1', name: 'Fang', diet: 'CARNIVORE', movement: 'PACER', size: 'LARGE',
  hueShift: 0, kills: 9, foodEaten: 2, level: 6, age: 210, generation: 4,
  clanName: 'Ember Kin', epitaph: 'A terror of the terrarium.', recordedAt: 1,
}

describe('HallOfFameGrid', () => {
  beforeEach(() => useHallOfFameStore.setState({ entries: [] }))

  it('explains how to earn a place when empty', () => {
    render(<HallOfFameGrid />)

    expect(screen.getByText(/No legends yet/)).toBeInTheDocument()
  })

  it('ranks remembered legends', () => {
    useHallOfFameStore.setState({ entries: [entry, { ...entry, id: 'c2', name: 'Moss', kills: 3, size: 'SMALL' }] })

    render(<HallOfFameGrid />)

    expect(screen.getByText('2 legends remembered')).toBeInTheDocument()
    expect(screen.getByText('Fang')).toBeInTheDocument()
    expect(screen.getByText('#1')).toBeInTheDocument()
    expect(screen.getByText('Kills 9 - Level 6 - Age 210s - Gen 4')).toBeInTheDocument()
    expect(screen.getByText('LARGE PACER CARNIVORE - Ember Kin')).toBeInTheDocument()
  })
})
