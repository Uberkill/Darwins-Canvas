import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { InkRadar } from './InkRadar'

describe('InkRadar', () => {
  it('shows neutral stats without a drawing', () => {
    render(<InkRadar analysis={null} />)

    expect(screen.getByText('HP 0%')).toBeInTheDocument()
    expect(screen.getByText('SPD 0%')).toBeInTheDocument()
    expect(screen.getByText('MET 0%')).toBeInTheDocument()
  })

  it('reflects a dense drawing as a tank', () => {
    render(<InkRadar analysis={{ inkVolume: 100, inkRatio: 1, coverage: 0.25 }} />)

    expect(screen.getByText('HP 300%')).toBeInTheDocument()
    expect(screen.getByText('SPD -50%')).toBeInTheDocument()
    expect(screen.getByText('MET 50%')).toBeInTheDocument()
  })
})
