import { render } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { MoodIcon } from './MoodIcon'
import type { MoodType } from '../types'

const MOODS: MoodType[] = ['HAPPY', 'SCARED', 'HUNGRY', 'SLEEPY', 'ANGRY', 'JOY', 'LOVE', 'GRIEF']

describe('MoodIcon', () => {
  it.each(MOODS)('renders an icon for %s', (mood) => {
    const { container } = render(<MoodIcon mood={mood} />)

    expect(container.querySelector('svg')).not.toBeNull()
  })

  it('falls back to a neutral icon for an unknown mood', () => {
    const { container } = render(<MoodIcon mood={'CONFUSED' as MoodType} />)

    expect(container.querySelector('svg')?.getAttribute('class')).toContain('lucide-meh')
  })

  it('honours the size prop', () => {
    const { container } = render(<MoodIcon mood="HAPPY" size={32} />)

    expect(container.querySelector('svg')?.getAttribute('width')).toBe('32')
  })
})
