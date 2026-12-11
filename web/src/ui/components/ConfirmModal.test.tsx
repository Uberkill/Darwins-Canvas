import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ConfirmModal } from './ConfirmModal'
import { useUIStore } from '../../store/useUIStore'

describe('ConfirmModal', () => {
  beforeEach(() => {
    useUIStore.setState({ confirmDialog: null })
  })

  it('renders nothing without a dialog', () => {
    const { container } = render(<ConfirmModal />)
    expect(container).toBeEmptyDOMElement()
  })

  it('confirms and cancels through the buttons', () => {
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    const { rerender } = render(<ConfirmModal />)

    useUIStore.getState().requestConfirm('Delete this?', onConfirm, onCancel)
    rerender(<ConfirmModal />)
    expect(screen.getByText('Delete this?')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(useUIStore.getState().confirmDialog).toBeNull()

    useUIStore.getState().requestConfirm('Delete this?', onConfirm, onCancel)
    rerender(<ConfirmModal />)
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(useUIStore.getState().confirmDialog).toBeNull()
  })

  it('cancels on Escape and confirms on Enter outside a button', () => {
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    const { rerender } = render(<ConfirmModal />)

    useUIStore.getState().requestConfirm('Sure?', onConfirm, onCancel)
    rerender(<ConfirmModal />)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onCancel).toHaveBeenCalledTimes(1)

    useUIStore.getState().requestConfirm('Sure?', onConfirm, onCancel)
    rerender(<ConfirmModal />)
    ;(document.activeElement as HTMLElement | null)?.blur()
    fireEvent.keyDown(window, { key: 'Enter' })
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('lets a focused button handle Enter itself', () => {
    const onConfirm = vi.fn()
    useUIStore.getState().requestConfirm('Sure?', onConfirm)
    render(<ConfirmModal />)

    screen.getByRole('button', { name: 'Cancel' }).focus()
    fireEvent.keyDown(window, { key: 'Enter' })

    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('cancels on a backdrop click but not on a click inside the dialog', () => {
    const onCancel = vi.fn()
    useUIStore.getState().requestConfirm('Sure?', vi.fn(), onCancel)
    const { container, rerender } = render(<ConfirmModal />)

    fireEvent.click(screen.getByText('Sure?'))
    expect(onCancel).not.toHaveBeenCalled()
    expect(useUIStore.getState().confirmDialog).not.toBeNull()

    fireEvent.click(container.querySelector('.confirm-backdrop')!)
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(useUIStore.getState().confirmDialog).toBeNull()
    rerender(<ConfirmModal />)
  })
})
