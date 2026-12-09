import { render, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ConfirmModal } from './ConfirmModal'
import { useUIStore } from '../../store/useUIStore'

describe('ConfirmModal keyboard handling', () => {
  beforeEach(() => {
    useUIStore.setState({ confirmDialog: null })
  })

  it('does not confirm on Enter while Cancel is focused', () => {
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    useUIStore.getState().requestConfirm('Delete this ecosystem?', onConfirm, onCancel)
    render(<ConfirmModal />)

    // The focus trap focuses the first button, which is Cancel.
    expect(document.activeElement?.textContent).toBe('Cancel')

    fireEvent.keyDown(window, { key: 'Enter' })

    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('confirms on Enter when focus is not on a dialog button', () => {
    const onConfirm = vi.fn()
    useUIStore.getState().requestConfirm('Delete this ecosystem?', onConfirm)
    render(<ConfirmModal />)

    ;(document.activeElement as HTMLElement | null)?.blur()
    fireEvent.keyDown(window, { key: 'Enter' })

    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('cancels on Escape', () => {
    const onCancel = vi.fn()
    useUIStore.getState().requestConfirm('Delete this ecosystem?', vi.fn(), onCancel)
    render(<ConfirmModal />)

    fireEvent.keyDown(window, { key: 'Escape' })

    expect(onCancel).toHaveBeenCalledTimes(1)
  })
})
