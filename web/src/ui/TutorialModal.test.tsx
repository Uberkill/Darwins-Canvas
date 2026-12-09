import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, beforeEach } from 'vitest'
import { TutorialModal } from './TutorialModal'
import { useUIStore } from '../store/useUIStore'

describe('TutorialModal', () => {
  beforeEach(() => {
    useUIStore.setState({ isTutorialOpen: true })
  })

  it('renders the quick start steps', () => {
    render(<TutorialModal />)
    expect(screen.getByText('1. Make a Creature')).toBeTruthy()
    expect(screen.getByText('6. Follow the Story')).toBeTruthy()
  })

  it('renders every field guide chapter with content', () => {
    render(<TutorialModal />)
    fireEvent.click(screen.getByText('Field Guide'))

    const navButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.guide-nav-item'))
    expect(navButtons.length).toBeGreaterThanOrEqual(14)

    for (const button of navButtons) {
      fireEvent.click(button)
      expect(document.querySelector('.guide-chapter-title')?.textContent).toBeTruthy()
      expect(document.querySelectorAll('.guide-topic').length).toBeGreaterThan(0)
    }
  })

  it('closes on the close button', () => {
    render(<TutorialModal />)
    fireEvent.click(screen.getByLabelText('Close Tutorial'))
    expect(useUIStore.getState().isTutorialOpen).toBe(false)
  })
})
