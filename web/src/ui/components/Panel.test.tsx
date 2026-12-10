import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { Panel } from './Panel'

describe('Panel', () => {
  it('renders children with the base class', () => {
    render(<Panel>Content</Panel>)

    expect(screen.getByText('Content')).toHaveClass('ds-panel')
  })

  it('merges extra classes and passes props through', () => {
    render(<Panel className="extra" aria-label="Stats">Content</Panel>)

    const panel = screen.getByLabelText('Stats')
    expect(panel).toHaveClass('ds-panel', 'extra')
  })
})
