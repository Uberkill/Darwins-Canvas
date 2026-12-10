import { createRef } from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { Button } from './Button'

describe('Button', () => {
  it('defaults to the primary variant', () => {
    render(<Button>Go</Button>)

    expect(screen.getByRole('button', { name: 'Go' })).toHaveClass('ds-btn', 'ds-btn-primary')
  })

  it('applies the requested variant and extra classes', () => {
    render(<Button variant="fab" className="extra">+</Button>)

    expect(screen.getByRole('button')).toHaveClass('ds-btn-fab', 'extra')
  })

  it('renders an optional icon before the label', () => {
    render(<Button icon={<span data-testid="icon" />}>Save</Button>)

    expect(screen.getByTestId('icon').parentElement).toHaveClass('ds-btn-icon')
  })

  it('forwards the ref and native button props', () => {
    const ref = createRef<HTMLButtonElement>()
    const onClick = vi.fn()
    render(<Button ref={ref} onClick={onClick} disabled>Off</Button>)

    expect(ref.current).toBeInstanceOf(HTMLButtonElement)
    expect(ref.current).toBeDisabled()
    fireEvent.click(ref.current!)
    expect(onClick).not.toHaveBeenCalled()
  })
})
