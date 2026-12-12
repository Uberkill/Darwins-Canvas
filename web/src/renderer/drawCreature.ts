import type { Creature } from '../types'
import { BASE_RENDER_SIZE, CAMERA_TILT, SHADOW_OFFSET_X, SHADOW_OFFSET_Y } from '../constants'
import { getImage } from './imageCache'

import { getDepthScale, getSpawnOffsetY, getWobbleRotation, getSquashStretch, getBreatheScale, getProjectedY, getBossAuraRadius } from './math2_5d'

/** Reused by getSquashStretch so drawing N creatures allocates nothing. */
const squashStretch = { scaleX: 1, scaleY: 1 }

// Frame image keys are built once per creature instead of once per frame.
// WeakMap: dead creatures are collected without any release bookkeeping.
const frameKeys = new WeakMap<Creature, Record<string, string>>()
function frameImageId(creature: Creature, frameState: string): string {
  let keys = frameKeys.get(creature)
  if (!keys) {
    keys = {}
    frameKeys.set(creature, keys)
  }
  return keys[frameState] ?? (keys[frameState] = `${creature.id}_${frameState}`)
}

// Precomputed shadow styles: the per-frame template string was a hot-path allocation.
const SHADOW_ALPHAS = Array.from(
  { length: 29 },
  (_, i) => `rgba(40, 32, 20, ${(i / 100).toFixed(2)})`,
)

/** Shadow fill style for a given elevation, or null when it is too faint. */
export function getShadowAlphaStyle(z: number): string | null {
  const alpha = Math.max(0, 0.28 - z * 0.004)
  if (alpha <= 0.005) return null
  return SHADOW_ALPHAS[Math.min(SHADOW_ALPHAS.length - 1, Math.round(alpha * 100))]
}

// Boss auras used to build a radial gradient and two colour strings per boss
// per frame. The gradient is cached by quantised geometry and the pulse is
// applied with globalAlpha instead of rebuilding the colour stops.
const AURA_RGB: Record<string, string> = {
  CARNIVORE: '255, 50, 50',
  HERBIVORE: '50, 255, 50',
}
const DEFAULT_AURA_RGB = '255, 215, 0'
const AURA_CACHE_MAX = 64
const auraGradientCache = new Map<string, CanvasGradient>()
let auraCacheCtx: CanvasRenderingContext2D | null = null

/** Cached radial aura gradient for one creature's diet and (quantised) size. */
export function getAuraGradient(
  ctx: CanvasRenderingContext2D,
  radius: number,
  size: number,
  diet: string,
): CanvasGradient {
  // Gradients are cheap to reuse but tied to the canvas that made them.
  if (auraCacheCtx !== ctx) {
    auraGradientCache.clear()
    auraCacheCtx = ctx
  }

  const r = Math.max(1, Math.round(radius / 4) * 4)
  const s = Math.max(1, Math.round(size / 8) * 8)
  const rgb = AURA_RGB[diet] ?? DEFAULT_AURA_RGB
  const key = `${rgb}_${s}_${r}`

  const cached = auraGradientCache.get(key)
  if (cached) {
    // LRU: keep frequently used gradients through zoom/size churn.
    auraGradientCache.delete(key)
    auraGradientCache.set(key, cached)
    return cached
  }
  if (auraGradientCache.size >= AURA_CACHE_MAX) {
    const oldest = auraGradientCache.keys().next().value
    if (oldest !== undefined) auraGradientCache.delete(oldest)
  }

  const gradient = ctx.createRadialGradient(0, -s / 2, r * 0.5, 0, -s / 2, r)
  gradient.addColorStop(0, `rgba(${rgb}, 1)`)
  gradient.addColorStop(1, 'rgba(0,0,0,0)')
  auraGradientCache.set(key, gradient)
  return gradient
}

/**
 * drawCreature.ts — renders a single creature on the canvas.
 *
 * Rendering features:
 * - Bottom-anchored: creature.y is the ground contact point
 * - Depth Scale: creature.y drives visual scale (far=smaller, near=larger)
 * - Wobble rotation (±5° when MOVING, based on direction)
 * - Squash/stretch (hoppers: stretch ascending, squash landing)
 * - Breathing idle animation: gentle ±2.5% scale pulse using creature.age
 * - Ground shadow (see drawCreatureShadow — called separately before this)
 * - try/catch fallback: coloured circle if image fails/hasn't loaded
 *
 * Transparent PNG: the drawingData PNG has a transparent background (no white
 * fill). Only pixels the user drew are visible. The ecosystem sky/ground
 * shows through undrawn areas — creatures look like actual creatures.
 */
export function drawCreature(ctx: CanvasRenderingContext2D, creature: Creature, worldHeight: number = 900): void {
  // Visual size is based on currentScale (which grows from 0.5 to 1.5)
  // We keep the hitbox separate.
  const size = BASE_RENDER_SIZE * creature.renderScale * (creature.currentScale || 1.0)

  // ── Depth Scale (perspective illusion) ──
  // Far creatures (top of map) are smaller; near creatures (bottom) are larger.
  const depthScale = getDepthScale(creature.y, worldHeight);

  const spawnOffsetY = getSpawnOffsetY(creature.age);

  ctx.save()
  // 2.5D Projection: squish Y according to tilt, but keep Z fully un-squished (jumping)
  ctx.translate(creature.x, getProjectedY(creature.y, creature.z, CAMERA_TILT, spawnOffsetY));

  // Apply depth scale — scales entire drawing context around the anchor point
  ctx.scale(depthScale, depthScale);

  // ── Wobble rotation ──
  ctx.rotate(getWobbleRotation(creature.state, creature.direction.vx));

  // ── Squash / Stretch (hoppers only) ──
  // Module-level scratch: the render loop must not allocate per creature.
  let { scaleX, scaleY } = getSquashStretch(creature.movement, creature.state, creature.hopPhase || 0, squashStretch);

  // ── Breathing idle animation ──
  const breathe = getBreatheScale(creature.age);
  scaleX *= breathe;
  scaleY *= breathe;

  // Flip horizontally if moving left (assuming drawn facing right)
  if (creature.direction.vx < 0) {
    scaleX *= -1;
  }

  ctx.scale(scaleX, scaleY);
  
  // ── Determine Animated State ──
  let frameState: 'IDLE' | 'SLEEPING' | 'EATING' | 'FIGHTING' = 'IDLE'
  if (creature.behavior === 'SLEEPING') {
    frameState = 'SLEEPING'
  } else if (creature.state === 'EATING' || creature.eatingTimer > 0 || creature.lungeTimer > 0) {
    frameState = 'EATING'
  } else if (creature.state === 'FIGHTING') {
    frameState = 'FIGHTING'
  }

  const base64Src = creature.bakedSprites ? creature.bakedSprites[frameState] : creature.drawingData
  const imgId = creature.bakedSprites ? frameImageId(creature, frameState) : creature.id

  // ── Draw creature image (bottom-anchored: top-left at -size/2, -size) ──
  try {
    const img = getImage(imgId, base64Src)
    if (img.complete && img.naturalWidth > 0) {
      const isElderly = creature.age > creature.maxAge * 0.8;
      if (creature.hitTimer && creature.hitTimer > 0) {
        // Deterministic shake derived from age: no Math.random in the render
        // path, so seeded replays and fuzz tests stay reproducible.
        const shakeX = Math.sin(creature.age * 100) * 1.5;
        const shakeY = Math.cos(creature.age * 130) * 1.5;
        ctx.translate(shakeX, shakeY);
      }
      
      // Boss Aura for Level 5+ creatures
      if (creature.level >= 5) {
        const age = creature.age || 0;

        const radius = getBossAuraRadius(creature.level, age, size);
        if (radius > 0) {
          // Pulse via alpha; the cached gradient holds the colour stops.
          const pulse = 0.3 + 0.2 * (0.5 + 0.5 * Math.sin(age * 3));
          const previousAlpha = ctx.globalAlpha;

          ctx.beginPath();
          ctx.arc(0, -size / 2, radius, 0, Math.PI * 2);

          ctx.globalAlpha = previousAlpha * pulse;
          ctx.fillStyle = getAuraGradient(ctx, radius, size, creature.diet);
          ctx.fill();
          ctx.globalAlpha = previousAlpha;
        }
      }

      // Elderly creatures fade instead of using a per-draw ctx.filter:
      // filters are re-applied for every creature and tank frame time on
      // mobile. Alpha is free, and the surrounding save/restore resets it.
      if (isElderly) ctx.globalAlpha = 0.72;
      ctx.drawImage(img, -size / 2, -size, size, size)
    } else {
      drawFallback(ctx, size, creature)
    }
  } catch {
    drawFallback(ctx, size, creature)
  }

  ctx.restore()
}

/**
 * drawCreatureShadow — renders the directional ground shadow BEFORE the creature.
 *
 * Shadow is offset in the direction of the DST "sun from upper-left", making it
 * visually clear that creatures are standing on a 3D ground plane.
 * Shadow also uses depth scale: far shadows are smaller (matching smaller creature).
 * Shadow fades and shrinks as the creature rises above the ground (hoppers).
 */
/**
 * A small clan-coloured ring at the creature's feet. The Renderer only calls
 * this when zoomed in, so a wide view of a big country stays clean.
 */
export function drawClanRing(
  ctx: CanvasRenderingContext2D,
  creature: Creature,
  color: string,
  worldHeight: number = 900,
): void {
  const depthScale = getDepthScale(creature.y, worldHeight)
  const radius = Math.max(4, 9 * depthScale * (creature.currentScale || 1))
  ctx.save()
  ctx.translate(creature.x, creature.y * CAMERA_TILT)
  ctx.scale(1, CAMERA_TILT)
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, Math.PI * 2)
  ctx.strokeStyle = color
  ctx.lineWidth = 2.5 / CAMERA_TILT
  ctx.stroke()
  ctx.restore()
}

export function drawCreatureShadow(ctx: CanvasRenderingContext2D, creature: Creature, worldHeight: number = 900): void {
  const size        = BASE_RENDER_SIZE * creature.renderScale * (creature.currentScale || 1.0)
  let z             = creature.z  // elevation

  // ── Spawn Drop Animation ──
  if (creature.age < 0.4) {
    const t = creature.age / 0.4;
    const n1 = 7.5625;
    const d1 = 2.75;
    let bounce = 0;
    if (t < 1 / d1) bounce = n1 * t * t;
    else if (t < 2 / d1) { const t2 = t - 1.5 / d1; bounce = n1 * t2 * t2 + 0.75; }
    else if (t < 2.5 / d1) { const t2 = t - 2.25 / d1; bounce = n1 * t2 * t2 + 0.9375; }
    else { const t2 = t - 2.625 / d1; bounce = n1 * t2 * t2 + 0.984375; }
    z += (1 - bounce) * 600; // Add to Z so shadow scales naturally during drop
  }

  const shadowStyle = getShadowAlphaStyle(z)
  if (!shadowStyle) return  // too faint to bother drawing

  // Depth scale: shadow matches visual creature size
  const depthScale = getDepthScale(creature.y, worldHeight);
  const scaleX  = Math.max(0.35, 1 - z * 0.012)

  ctx.save()
  // 2.5D Projection: ground shadow anchors to the tilted floor,
  // then offset in the sun direction (SHADOW_OFFSET) for the DST directional look.
  ctx.translate(
    creature.x + SHADOW_OFFSET_X * depthScale,
    creature.y * CAMERA_TILT + SHADOW_OFFSET_Y * depthScale
  )
  ctx.scale(scaleX * depthScale, depthScale)
  ctx.fillStyle = shadowStyle
  ctx.beginPath()
  // Wider, more elongated ellipse to sell the flat-ground-plane look
  ctx.ellipse(0, 2, size * 0.42, size * 0.09, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** Fallback: coloured circle when image fails — render loop never crashes. */
function drawFallback(ctx: CanvasRenderingContext2D, size: number, creature: Creature): void {
  const colors: Record<string, string> = {
    HERBIVORE: '#8ab868',
    CARNIVORE: '#e07070',
  }
  ctx.beginPath()
  ctx.arc(0, -size / 2, size / 2, 0, Math.PI * 2)
  ctx.fillStyle = colors[creature.diet] ?? '#c8a882'
  ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.12)'
  ctx.lineWidth = 1.5
  ctx.stroke()
}

/**
 * drawTrackingMarker — renders the visual crosshair/diamond above a tracked creature.
 * Called in Pass 2 of the renderer to ensure it floats above all sprites.
 */
export function drawTrackingMarker(ctx: CanvasRenderingContext2D, creature: Creature, timestamp: number, worldHeight: number = 900): void {
  const size = BASE_RENDER_SIZE * creature.renderScale * (creature.currentScale || 1.0);
  const depthScale = getDepthScale(creature.y, worldHeight);
  
  ctx.save();
  // Anchor to creature's head (True 2.5D projection + depth scale)
  ctx.translate(creature.x, (creature.y * CAMERA_TILT) - creature.z - size * depthScale - 20);
  
  // Pulse animation using timestamp (O(1) CPU, no React state)
  const pulse = Math.sin(timestamp / 200);
  const scale = (1 + pulse * 0.15) * depthScale;
  ctx.scale(scale, scale);
  
  // Draw glowing diamond
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(10, 0);
  ctx.lineTo(0, 10);
  ctx.lineTo(-10, 0);
  ctx.closePath();
  
  ctx.fillStyle = '#FF6B9E'; // primary pink
  ctx.shadowColor = '#FF6B9E';
  ctx.shadowBlur = 10;
  ctx.fill();
  
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'white';
  ctx.stroke();
  
  ctx.restore();
}

