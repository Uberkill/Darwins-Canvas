import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { labelOf, READ_ALOUD_MAX_CHARS, useReadAloud } from './useReadAloud'

const speak = vi.fn()
const cancel = vi.fn()

class FakeUtterance {
  text: string
  constructor(text: string) {
    this.text = text
  }
}

const hover = (element: Element) =>
  element.dispatchEvent(new MouseEvent('pointerover', { bubbles: true }))

describe('useReadAloud', () => {
  beforeEach(() => {
    speak.mockReset()
    cancel.mockReset()
    vi.stubGlobal('speechSynthesis', { speak, cancel })
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
    document.body.innerHTML = '<button aria-label="Resume Game">Resume</button><button>Plain label</button>'
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('reads a label, preferring the aria-label and speaking it once', () => {
    renderHook(() => useReadAloud(true))
    const button = document.querySelector('button')!

    hover(button)
    hover(button)

    expect(speak).toHaveBeenCalledTimes(1)
    expect((speak.mock.calls[0][0] as FakeUtterance).text).toBe('Resume Game')
  })

  it('falls back to the visible text and re-reads after leaving', () => {
    renderHook(() => useReadAloud(true))
    const button = document.querySelectorAll('button')[1]

    hover(button)
    button.dispatchEvent(new MouseEvent('pointerout', { bubbles: true }))
    hover(button)

    expect(speak).toHaveBeenCalledTimes(2)
    expect((speak.mock.calls[0][0] as FakeUtterance).text).toBe('Plain label')
  })

  it('does nothing while disabled or without speech support', () => {
    renderHook(() => useReadAloud(false))
    hover(document.querySelector('button')!)
    expect(speak).not.toHaveBeenCalled()

    vi.unstubAllGlobals()
    renderHook(() => useReadAloud(true))
    expect(() => hover(document.querySelector('button')!)).not.toThrow()
  })

  it('cuts a very long label', () => {
    document.body.innerHTML = `<button>${'word '.repeat(60)}</button>`

    expect(labelOf(document.querySelector('button'))!.length).toBe(READ_ALOUD_MAX_CHARS)
    expect(labelOf(null)).toBeNull()
  })
})
