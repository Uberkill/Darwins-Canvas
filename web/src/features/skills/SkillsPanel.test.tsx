import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { SkillsPanel } from './SkillsPanel'
import { worldRef } from '../../engine/worldRef'
import { createMockCreature } from '../../test/factories'
import type { Clan } from '../../types'

const original = { clans: worldRef.current.clans, creatures: worldRef.current.creatures }

const clan = (id: string, name: string, extinctAt?: number): Clan =>
  ({ id, name, color: '#FF6B9E', foundedAt: 0, extinctAt })

describe('SkillsPanel', () => {
  beforeEach(() => {
    worldRef.current.clans = []
    worldRef.current.creatures = []
  })

  afterEach(() => {
    worldRef.current.clans = original.clans
    worldRef.current.creatures = original.creatures
  })

  it('groups earned skill levels per clan', () => {
    worldRef.current.clans = [clan('a', 'Ember Kin')]
    worldRef.current.creatures = [
      createMockCreature({ clanId: 'a', skills: { BUILDER: 20 } }),
      createMockCreature({ clanId: 'a', skills: { BUILDER: 30 } }),
      createMockCreature({ clanId: 'a', skills: { MINER: 10 } }),
    ]

    render(<SkillsPanel />)

    expect(screen.getByText(/Builder Lv 3/)).toBeInTheDocument()
    expect(screen.getByText(/x2/)).toBeInTheDocument()
    expect(screen.getByText(/Miner Lv 1/)).toBeInTheDocument()
  })

  it('explains an unskilled world', () => {
    worldRef.current.clans = [clan('a', 'Ember Kin')]
    worldRef.current.creatures = [createMockCreature({ clanId: 'a' })]

    render(<SkillsPanel />)

    expect(screen.getByText(/No creature has earned a skill yet/)).toBeInTheDocument()
  })

  it('marks faded clans with no living holders', () => {
    worldRef.current.clans = [clan('a', 'Ember Kin', 5)]

    render(<SkillsPanel />)

    expect(screen.getByText('faded')).toBeInTheDocument()
  })
})
