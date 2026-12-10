import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { Tabs } from './Tabs'

const tabs = [
  { id: 'a', label: 'Alpha' },
  { id: 'b', label: 'Beta' },
  { id: 'c', label: 'Gamma' },
]

describe('Tabs', () => {
  it('exposes tab semantics with one roving tabstop', () => {
    render(<Tabs tabs={tabs} activeTab="a" onTabChange={vi.fn()} />)

    const all = screen.getAllByRole('tab')
    expect(all).toHaveLength(3)
    expect(all[0]).toHaveAttribute('aria-selected', 'true')
    expect(all[0]).toHaveAttribute('tabindex', '0')
    expect(all[1]).toHaveAttribute('tabindex', '-1')
  })

  it('selects on click', () => {
    const onChange = vi.fn()
    render(<Tabs tabs={tabs} activeTab="a" onTabChange={onChange} />)

    fireEvent.click(screen.getByRole('tab', { name: 'Beta' }))

    expect(onChange).toHaveBeenCalledWith('b')
  })

  it('moves with the arrow keys, wrapping around', () => {
    const onChange = vi.fn()
    render(<Tabs tabs={tabs} activeTab="a" onTabChange={onChange} />)
    const first = screen.getByRole('tab', { name: 'Alpha' })

    fireEvent.keyDown(first, { key: 'ArrowRight' })
    expect(onChange).toHaveBeenLastCalledWith('b')

    fireEvent.keyDown(first, { key: 'ArrowLeft' })
    expect(onChange).toHaveBeenLastCalledWith('c')
  })

  it('jumps with Home and End', () => {
    const onChange = vi.fn()
    render(<Tabs tabs={tabs} activeTab="b" onTabChange={onChange} />)
    const active = screen.getByRole('tab', { name: 'Beta' })

    fireEvent.keyDown(active, { key: 'Home' })
    expect(onChange).toHaveBeenLastCalledWith('a')

    fireEvent.keyDown(active, { key: 'End' })
    expect(onChange).toHaveBeenLastCalledWith('c')
  })

  it('uses up/down in the vertical variant', () => {
    const onChange = vi.fn()
    render(<Tabs tabs={tabs} activeTab="a" onTabChange={onChange} variant="vertical" />)

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Alpha' }), { key: 'ArrowDown' })

    expect(onChange).toHaveBeenCalledWith('b')
  })
})
