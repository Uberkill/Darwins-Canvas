import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { Badge } from './Badge'

describe('Badge', () => {
  it('renders its children with the base class', () => {
    render(<Badge>New</Badge>)

    expect(screen.getByText('New')).toHaveClass('ds-badge')
  })

  it('renders an optional icon and merges extra classes and props', () => {
    render(
      <Badge icon={<span data-testid="icon" />} className="extra" title="hint">
        Beta
      </Badge>,
    )

    const badge = screen.getByTitle('hint')
    expect(badge).toHaveClass('ds-badge', 'extra')
    expect(screen.getByTestId('icon').parentElement).toHaveClass('ds-badge-icon')
  })
})
