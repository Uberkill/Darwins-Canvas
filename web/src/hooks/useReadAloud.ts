import { useEffect } from 'react'

/**
 * useReadAloud - speaks the label of whatever control the player hovers or
 * focuses, when the Read Aloud setting is on.
 *
 * Uses the browser's speech synthesis; without it (or with the setting off)
 * this is a no-op. A control is spoken once per hover, not on every
 * pointerover, so the app does not chatter.
 */
export const READ_ALOUD_MAX_CHARS = 120

const SPEAKABLE = '[aria-label], button, [role="button"], a, label, h1, h2, h3'

export function labelOf(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null
  const element = target.closest<HTMLElement>(SPEAKABLE)
  if (!element) return null
  const text = element.getAttribute('aria-label') ?? element.textContent?.trim()
  if (!text) return null
  return text.replace(/\s+/g, ' ').slice(0, READ_ALOUD_MAX_CHARS)
}

export function useReadAloud(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    const synth = window.speechSynthesis
    let lastSpoken = ''

    const speak = (event: Event) => {
      const text = labelOf(event.target)
      if (!text || text === lastSpoken) return
      lastSpoken = text
      synth.cancel()
      synth.speak(new SpeechSynthesisUtterance(text))
    }
    const forget = () => { lastSpoken = '' }

    window.addEventListener('focusin', speak)
    window.addEventListener('pointerover', speak)
    window.addEventListener('pointerout', forget)
    return () => {
      window.removeEventListener('focusin', speak)
      window.removeEventListener('pointerover', speak)
      window.removeEventListener('pointerout', forget)
      synth.cancel()
    }
  }, [enabled])
}
