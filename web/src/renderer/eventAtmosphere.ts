import type { WorldState, WorldEventType } from '../types'
import { getShakeOffset } from './math2_5d'

interface EventMood {
  tint: [number, number, number]
  flash: [number, number, number]
  trauma: number
}

/** One colour identity and one kick per Act of God. */
const EVENT_MOODS: Record<WorldEventType, EventMood> = {
  METEOR:    { tint: [255, 120, 60],  flash: [255, 210, 168], trauma: 0.9 },
  PLAGUE:    { tint: [150, 190, 90],  flash: [200, 230, 160], trauma: 0.45 },
  BLOOM:     { tint: [255, 170, 200], flash: [255, 224, 236], trauma: 0.3 },
  MIGRATION: { tint: [120, 190, 220], flash: [208, 236, 247], trauma: 0.45 },
  COLD_SNAP: { tint: [150, 200, 245], flash: [228, 242, 255], trauma: 0.55 },
}

const TRAUMA_DECAY_PER_SECOND = 1.4
const FLASH_DECAY_PER_SECOND = 2.4
const MAX_SHAKE_PX = 8

/**
 * eventAtmosphere.ts - the screen-space treatment for Acts of God.
 *
 * Reads only the transient event state on the scratchpad (never saved) and
 * owns its own presentation state: a decaying trauma for camera shake, a
 * flash on impact, and a slowly-fading colour grade while the event runs.
 * The simulation itself is untouched.
 */
export class EventAtmosphere {
  /** Camera-shake offset for the current frame, in logical screen pixels. */
  readonly shake = { x: 0, y: 0 }

  private lastEventKey = ''
  private eventType: WorldEventType | null = null
  private activeSince = 0
  private flash = 0
  private trauma = 0

  private edgeGradients = new Map<WorldEventType, CanvasGradient>()
  private gradientW = 0
  private gradientH = 0

  /**
   * Advances the effect state by `dt` seconds of world time.
   * A newly started event kicks the shake and the flash exactly once.
   */
  update(world: Readonly<WorldState>, dt: number): void {
    const active = world.scratchpad.activeEvent
    const key = active ? `${active.type}|${active.endsAt}` : ''

    if (active && key !== this.lastEventKey) {
      this.eventType = active.type
      this.activeSince = world.totalTime
      this.flash = 1
      this.trauma = Math.max(this.trauma, EVENT_MOODS[active.type].trauma)
    }
    this.lastEventKey = key
    if (!active) this.eventType = null

    this.trauma = Math.max(0, this.trauma - dt * TRAUMA_DECAY_PER_SECOND)
    this.flash = Math.max(0, this.flash - dt * FLASH_DECAY_PER_SECOND)

    getShakeOffset(this.trauma, world.totalTime, this.shake, MAX_SHAKE_PX)
  }

  /** How strongly the event tint shows right now (0..1), with fades at both ends. */
  private intensity(world: Readonly<WorldState>): number {
    const active = world.scratchpad.activeEvent
    if (!active || !this.eventType) return 0
    const elapsed = world.totalTime - this.activeSince
    const remaining = active.endsAt - world.totalTime
    const fadeIn = Math.min(1, Math.max(0, elapsed / 0.6))
    const fadeOut = Math.min(1, Math.max(0, remaining / 1.5))
    return fadeIn * fadeOut
  }

  private getEdgeGradient(ctx: CanvasRenderingContext2D, type: WorldEventType, w: number, h: number): CanvasGradient {
    if (w !== this.gradientW || h !== this.gradientH) {
      this.edgeGradients.clear()
      this.gradientW = w
      this.gradientH = h
    }
    let gradient = this.edgeGradients.get(type)
    if (!gradient) {
      const [r, g, b] = EVENT_MOODS[type].tint
      gradient = ctx.createRadialGradient(
        w / 2, h / 2, Math.min(w, h) * 0.35,
        w / 2, h / 2, Math.max(w, h) * 0.75,
      )
      gradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`)
      gradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0.35)`)
      this.edgeGradients.set(type, gradient)
    }
    return gradient
  }

  /**
   * Paints the tint, the edge haze and the impact flash in screen space.
   * Call after lighting and before HUD layers like speech bubbles.
   */
  draw(
    ctx: CanvasRenderingContext2D,
    dpr: number,
    world: Readonly<WorldState>,
    logicalW: number,
    logicalH: number,
    reducedMotion: boolean,
  ): void {
    const type = this.eventType
    const mood = type ? EVENT_MOODS[type] : null
    const intensity = this.intensity(world)
    if (!type || !mood || (intensity <= 0.01 && this.flash <= 0.01)) return

    ctx.save()
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    if (intensity > 0.01) {
      const [r, g, b] = mood.tint
      ctx.globalCompositeOperation = 'multiply'
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(0.2 * intensity).toFixed(3)})`
      ctx.fillRect(0, 0, logicalW, logicalH)

      ctx.fillStyle = this.getEdgeGradient(ctx, type, logicalW, logicalH)
      ctx.fillRect(0, 0, logicalW, logicalH)
    }

    // Flashes can trigger photosensitivity, so reduced motion skips them.
    if (this.flash > 0.01 && !reducedMotion) {
      const [r, g, b] = mood.flash
      ctx.globalCompositeOperation = 'screen'
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(0.4 * this.flash).toFixed(3)})`
      ctx.fillRect(0, 0, logicalW, logicalH)
    }

    ctx.restore()
  }
}
