import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, beforeEach } from 'vitest'
import { Tooltip } from './Tooltip'
import { useSettingsStore } from '../store/useSettingsStore'

function renderTooltip(over: Partial<{
  position: 'top' | 'bottom'
  align: 'center' | 'left' | 'right'
  variant: 'decal' | 'god'
  className: string
}> = {}) {
  render(
    <Tooltip content="Helpful text" {...over}>
      <button>Trigger</button>
    </Tooltip>,
  )
  return screen.getByText('Trigger').parentElement as HTMLElement
}

describe('Tooltip', () => {
  beforeEach(() => {
    useSettingsStore.setState({ uiScale: 1 })
  })

  it('shows on hover and hides on leave, in a body portal', () => {
    const trigger = renderTooltip()

    fireEvent.mouseEnter(trigger)
    const tooltip = screen.getByRole('tooltip')
    expect(tooltip).toHaveTextContent('Helpful text')
    expect(tooltip.parentElement).toBe(document.body)
    expect(trigger).toHaveAttribute('aria-describedby', tooltip.id)

    fireEvent.mouseLeave(trigger)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    expect(trigger).not.toHaveAttribute('aria-describedby')
  })

  it('shows on focus and hides on blur', () => {
    const trigger = renderTooltip()

    fireEvent.focus(trigger)
    expect(screen.getByRole('tooltip')).toBeInTheDocument()

    fireEvent.blur(trigger)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('positions below and aligns right', () => {
    const trigger = renderTooltip({ position: 'bottom', align: 'right' })
    fireEvent.mouseEnter(trigger)

    const tooltip = screen.getByRole('tooltip')
    expect(tooltip).toHaveClass('tooltip-bottom')
    expect(tooltip.style.transform).toBe('translate(-100%, 0) scale(1)')
    expect(tooltip.style.transformOrigin).toBe('top right')
  })

  it('aligns left on top', () => {
    const trigger = renderTooltip({ align: 'left' })
    fireEvent.mouseEnter(trigger)

    expect(screen.getByRole('tooltip').style.transform).toBe('translate(0%, -100%) scale(1)')
  })

  it('scales with the UI scale setting', () => {
    useSettingsStore.setState({ uiScale: 0.8 })
    const trigger = renderTooltip()
    fireEvent.mouseEnter(trigger)

    expect(screen.getByRole('tooltip').style.transform).toContain('scale(0.8)')
  })

  it('uses the god variant class and extra class names', () => {
    const trigger = renderTooltip({ variant: 'god', className: 'extra' })
    fireEvent.mouseEnter(trigger)

    const tooltip = screen.getByRole('tooltip')
    expect(tooltip).toHaveClass('god-tooltip-fixed', 'extra')
  })
})
