import { render, screen, fireEvent } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ExperimentsPanel } from './ExperimentsPanel'
import { worldRef } from '../../engine/worldRef'
import { createMockWorld } from '../../test/factories'

describe('ExperimentsPanel', () => {
  const original = worldRef.current

  beforeEach(() => {
    vi.useFakeTimers()
    worldRef.current = createMockWorld()
    worldRef.current.scratchpad.experiment = undefined
    worldRef.current.scratchpad.lastExperiment = undefined
  })

  afterEach(() => {
    worldRef.current = original
    vi.useRealTimers()
  })

  it('lists the hypotheses', () => {
    render(<ExperimentsPanel />)

    expect(screen.getByText('Remove the hunters')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Run experiment' })).toHaveLength(3)
  })

  it('starts one experiment and locks the rest', () => {
    render(<ExperimentsPanel />)

    fireEvent.click(screen.getAllByRole('button', { name: 'Run experiment' })[0])

    expect(worldRef.current.scratchpad.experiment).toBeDefined()
    expect(screen.getByText(/Running: Remove the hunters/)).toBeInTheDocument()
    for (const button of screen.getAllByRole('button')) expect(button).toBeDisabled()
  })

  it('shows the last outcome', () => {
    worldRef.current.scratchpad.lastExperiment = {
      id: 'drought', title: 'Call a drought', baseline: 20, result: 12,
      predicted: 'DOWN', observed: 'DOWN', correct: true,
    }

    render(<ExperimentsPanel />)

    expect(screen.getByText('Prediction confirmed')).toBeInTheDocument()
    expect(screen.getByText(/Call a drought: 20 to 12/)).toBeInTheDocument()
  })
})
