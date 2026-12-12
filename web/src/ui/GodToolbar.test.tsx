import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { GodToolbar } from './GodToolbar'
import { worldRef } from '../engine/worldRef'
import { createMockWorld } from '../test/factories'
import { useRewardsStore } from '../features/rewards/useRewardsStore'

describe('GodToolbar', () => {
  beforeEach(() => {
    worldRef.current = createMockWorld()
    useRewardsStore.setState({ unlocks: [] })
  })

  it('shows the devotion meter', () => {
    worldRef.current.devotion = { faith: 4, fear: 2 }
    render(<GodToolbar />)

    expect(screen.getByLabelText('Faith 4, Fear 2')).toBeInTheDocument()
  })

  it('disables priced tools the player cannot afford', () => {
    render(<GodToolbar />)

    expect(screen.getByRole('button', { name: /Bless/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Dread/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Heal/ })).toBeEnabled()
  })

  it('enables a priced tool once its devotion is banked', () => {
    worldRef.current.devotion = { faith: 10, fear: 10 }
    render(<GodToolbar />)

    expect(screen.getByRole('button', { name: /Bless/ })).toBeEnabled()
    expect(screen.getByRole('button', { name: /Dread/ })).toBeEnabled()
  })
})
