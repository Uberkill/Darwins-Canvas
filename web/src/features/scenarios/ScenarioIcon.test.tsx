import { render } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { ScenarioIcon } from './ScenarioIcon'

describe('ScenarioIcon', () => {
  it.each(['Sun', 'Crown', 'Scale', 'Calendar'] as const)('renders a %s icon', (name) => {
    const { container } = render(<ScenarioIcon name={name} />)

    expect(container.querySelector('svg')).not.toBeNull()
    expect(container.querySelector('svg')?.getAttribute('class')).toContain(`lucide-${name.toLowerCase()}`)
  })

  it('falls back to the Sun for unknown names', () => {
    const { container } = render(<ScenarioIcon name={'Nope' as never} />)

    expect(container.querySelector('svg')?.getAttribute('class')).toContain('lucide-sun')
  })

  it('honours the size prop', () => {
    const { container } = render(<ScenarioIcon name="Crown" size={40} />)

    expect(container.querySelector('svg')?.getAttribute('width')).toBe('40')
  })
})
