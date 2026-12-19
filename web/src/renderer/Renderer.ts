import type { WorldState, Creature, Plant, Structure } from '../types'
import { drawPlant } from './drawPlant'
import { drawStructure } from './drawStructure'
import { drawCreature, drawCreatureShadow, drawTrackingMarker, drawClanRing } from './drawCreature'
import { BASE_RENDER_SIZE, CAMERA_TILT, getRenderDpr } from '../constants'
import { useEngineStore } from '../store/useEngineStore';
import { useTrackingStore } from '../features/tracking/useTrackingStore';
import { drawEnvironment } from './drawEnvironment'
import { drawEffects } from './drawEffects'
import { getNightAlpha } from './lighting'
import { getDepthScale, getViewRect, isInView } from './math2_5d'
import { TerrainBaker } from './terrainBaker'
import { LightingPass } from './lightingPass'
import { DustField } from './dust'
import { drawSpeechBubbles } from './speechBubbles'
import { EventAtmosphere } from './eventAtmosphere'
import { contestedClanIds, settlementClaims } from '../engine/claims'
import { drawWorkIndicator } from './drawWork'
import { drawWarIndicator } from './drawWar'

// Reused every frame: clan id -> colour, only filled when zoomed in.
const clanColorById = new Map<string, string>()

/**
 * GameRenderer strictly paints pixels. It does not mutate world state.
 * It uses a pre-allocated renderBuffer to prevent Garbage Collection (GC)
 * micro-stutters during the 60fps loop.
 *
 * Heavy passes live in their own modules: terrainBaker (floor), lightingPass
 * (night), dust (atmosphere) and speechBubbles (HUD chatter).
 */
export class GameRenderer {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private dpr: number

  // Zero-GC buffer: Avoids allocating a new array via .filter() or .concat() every frame
  private renderBuffer: ((Creature | Plant | Structure) | null)[]
  private entityCount: number = 0

  // Ghost image cache to prevent allocating 60 Image objects per second
  private pendingGhostImg: HTMLImageElement | null = null;
  private pendingGhostDataSrc: string | null = null;

  private terrain: TerrainBaker
  private lighting: LightingPass
  private dust: DustField
  private atmosphere: EventAtmosphere
  private lastTotalTime: number = 0

  private fogGradCache: CanvasGradient | null = null;
  private vignetteGradCache: CanvasGradient | null = null;
  private skyGradCache: CanvasGradient | null = null;
  private skyGradHeight = 0;

  // Reused each frame so the shaken camera never allocates.
  private shakenCamera = { x: 0, y: 0, zoom: 1 }
  private reducedMotion = false
  private motionQuery: MediaQueryList | null = null

  private handleMotionPreference = (event: MediaQueryListEvent) => {
    this.reducedMotion = event.matches
  }

  constructor(canvas: HTMLCanvasElement, dpr: number = getRenderDpr()) {
    this.canvas = canvas
    this.dpr = dpr
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Could not get 2D context')
    this.ctx = ctx

    // Pre-allocate buffer for up to 10000 entities
    this.renderBuffer = new Array(10000)
    for (let i = 0; i < 10000; i++) this.renderBuffer[i] = null

    this.terrain = new TerrainBaker()
    this.lighting = new LightingPass()
    this.dust = new DustField(this.dpr)
    this.atmosphere = new EventAtmosphere()

    // jsdom has no matchMedia; browsers do.
    if (typeof window.matchMedia === 'function') {
      this.motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
      this.reducedMotion = this.motionQuery.matches
      this.motionQuery.addEventListener('change', this.handleMotionPreference)
    }

    // Initial resize to setup context
    this.resize(window.innerWidth, window.innerHeight)
  }

  /**
   * Resizes the physical canvas while maintaining logical CSS bounds.
   */
  public resize(logicalWidth: number, logicalHeight: number) {
    // Browser zoom changes devicePixelRatio and fires resize. The backing
    // store must follow the live DPR, or every pointer coordinate (converted
    // with the live DPR) drifts away from what is drawn.
    this.dpr = getRenderDpr()

    this.canvas.style.width = `${logicalWidth}px`
    this.canvas.style.height = `${logicalHeight}px`
    this.canvas.width = logicalWidth * this.dpr
    this.canvas.height = logicalHeight * this.dpr

    this.lighting.resize(logicalWidth, logicalHeight, this.dpr)

    // Cache Screen-Space Atmospheric Fog (top 20% of screen)
    // Needs to multiply by dpr for Retina/High-DPI screens!
    this.fogGradCache = this.ctx.createLinearGradient(0, 0, 0, logicalHeight * this.dpr * 0.20);
    this.fogGradCache.addColorStop(0.0, 'rgba(239, 230, 213, 0.15)'); // Tuned down from 0.35 to 0.15
    this.fogGradCache.addColorStop(1.0, 'rgba(239, 230, 213, 0.0)');

    // Cache Screen-Space Macro-Lens Vignette
    const cx = (logicalWidth * this.dpr) / 2;
    const cy = (logicalHeight * this.dpr) / 2;
    const radius = Math.max(logicalWidth, logicalHeight) * this.dpr * 0.8;
    this.vignetteGradCache = this.ctx.createRadialGradient(cx, cy, radius * 0.4, cx, cy, radius);
    this.vignetteGradCache.addColorStop(0, 'rgba(0, 0, 0, 0.0)');
    this.vignetteGradCache.addColorStop(1, 'rgba(20, 10, 0, 0.10)'); // Tuned down from 0.30 to 0.10
  }

  /**
   * Paints the world state. 
   */
  public draw(world: WorldState) {
    const { worldWidth, worldHeight, camera } = world
    const dt = Math.min(0.1, (world.totalTime - this.lastTotalTime) || 0);
    this.lastTotalTime = world.totalTime;

    // Event atmosphere first: it owns the shake offset used by every world pass.
    this.atmosphere.update(world, dt);
    const shakeX = this.reducedMotion ? 0 : this.atmosphere.shake.x;
    const shakeY = this.reducedMotion ? 0 : this.atmosphere.shake.y;

    // 1. Clear physical canvas background
    this.ctx.save();
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); // reset to physical
    this.ctx.fillStyle = '#1e1e1e'; // void color
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.restore();

    // Check if we need to bake terrain
    if (!this.terrain.baked || world.flags.terrainChanged) {
      this.terrain.bake(world);
      world.flags.terrainChanged = false; // Safe: draw() now accepts mutable WorldState
    }

    this.ctx.save();
    
    // Apply camera matrix
    const logicalW = this.canvas.width / this.dpr;
    const logicalH = this.canvas.height / this.dpr;
    // Visible world region: everything outside it is skipped below.
    const view = getViewRect(camera, logicalW, logicalH);
    this.ctx.scale(this.dpr, this.dpr); // Scale for high-DPI screens first
    this.ctx.translate(logicalW / 2 + shakeX, logicalH / 2 + shakeY);
    this.ctx.scale(camera.zoom, camera.zoom);
    this.ctx.translate(-camera.x, -camera.y);

    // 2. Draw the tilted 2.5D ground plane inside a squished context
    this.ctx.save();
    this.ctx.scale(1, CAMERA_TILT);
    this.ctx.clearRect(0, 0, worldWidth, worldHeight);

    // ── 2a. Floor Base Gradient & Terrain ───────────────────────────────────────
    // Draw the pre-baked terrain directly as the floor
    this.terrain.drawTo(this.ctx, worldWidth, worldHeight);

    // ── 2b. Sky / Horizon Strip at the very top ───────────────────────────────
    // DST always has a pale sky visible above the top of the ground plane.
    // We draw it in the top 12% of the world, fading into the floor color.
    const skyH = worldHeight * 0.12;
    // Cached like the fog/vignette gradients: it only depends on worldHeight,
    // and this used to allocate a native gradient every frame.
    if (!this.skyGradCache || this.skyGradHeight !== skyH) {
      const skyGrad = this.ctx.createLinearGradient(0, 0, 0, skyH);
      skyGrad.addColorStop(0.0, 'rgba(180, 205, 220, 0.85)'); // sky blue
      skyGrad.addColorStop(0.6, 'rgba(200, 215, 210, 0.35)');
      skyGrad.addColorStop(1.0, 'rgba(204, 196, 176, 0.00)'); // fades to floor
      this.skyGradCache = skyGrad;
      this.skyGradHeight = skyH;
    }
    this.ctx.fillStyle = this.skyGradCache;
    this.ctx.fillRect(0, 0, worldWidth, skyH);

    this.ctx.restore();

    // ── 2c. Clan territory ───────────────────────────────────────────────────
    // A soft ground wash under each settlement, drawn on the tilted plane so
    // it lies flat like the terrain (and under every entity). Contested claims
    // (two clans' territory overlapping) get a dashed warning ring.
    const claims = settlementClaims(world)
    if (claims.length > 0) {
      const colors = new Map<string, string>()
      for (const clan of world.clans ?? []) colors.set(clan.id, clan.color)
      const contested = contestedClanIds(world)
      this.ctx.save()
      this.ctx.scale(1, CAMERA_TILT)
      for (const claim of claims) {
        const color = colors.get(claim.clanId)
        if (!color) continue
        this.ctx.beginPath()
        this.ctx.ellipse(claim.x, claim.y, claim.radius, claim.radius, 0, 0, Math.PI * 2)
        this.ctx.globalAlpha = 0.07
        this.ctx.fillStyle = color
        this.ctx.fill()
        this.ctx.globalAlpha = 0.28
        this.ctx.strokeStyle = contested.has(claim.clanId) ? '#E05555' : color
        this.ctx.lineWidth = 3 / CAMERA_TILT
        if (contested.has(claim.clanId)) this.ctx.setLineDash([10 / CAMERA_TILT, 8 / CAMERA_TILT])
        this.ctx.stroke()
        this.ctx.setLineDash([])
      }
      this.ctx.restore()
    }


    // 3. Zero-GC buffer copy
    this.entityCount = 0
    
    // Copy plants (culled: on a 3x map most entities are off-screen)
    for (let i = 0; i < world.plants.length; i++) {
      const plant = world.plants[i]
      if (!isInView(plant.x, plant.y, view)) continue
      if (this.entityCount < this.renderBuffer.length) {
        this.renderBuffer[this.entityCount++] = plant
      }
    }

    // Copy creatures
    for (let i = 0; i < world.creatures.length; i++) {
      const creature = world.creatures[i]
      if (!isInView(creature.x, creature.y, view)) continue
      if (this.entityCount < this.renderBuffer.length) {
        this.renderBuffer[this.entityCount++] = creature
      }
    }

    // Copy structures (few, but they share the depth sort with everything else)
    const structures = world.structures ?? []
    for (let i = 0; i < structures.length; i++) {
      const structure = structures[i]
      if (!isInView(structure.x, structure.y, view)) continue
      if (this.entityCount < this.renderBuffer.length) {
        this.renderBuffer[this.entityCount++] = structure
      }
    }

    // Null trailing indices to release dead references
    for (let i = this.entityCount; i < this.renderBuffer.length; i++) {
      if (this.renderBuffer[i] === null) break // already clean
      this.renderBuffer[i] = null
    }

    // 4. Zero-GC Insertion Sort by Y coordinate (O(N) for nearly sorted data)
    for (let i = 1; i < this.entityCount; i++) {
      const current = this.renderBuffer[i]!
      let j = i - 1
      while (j >= 0 && this.renderBuffer[j]!.y > current.y) {
        this.renderBuffer[j + 1] = this.renderBuffer[j]
        j--
      }
      this.renderBuffer[j + 1] = current
    }

    // 4.5 Draw Lure (if active)
    if (world.activeLure) {
      const { x, y, timer } = world.activeLure
      
      this.ctx.save()
      this.ctx.translate(x, y * CAMERA_TILT)
      
      this.ctx.beginPath()
      // Pulsating ring effect
      const pulse = 1 + Math.sin(world.totalTime * 10) * 0.2
      // Because we translate, we draw at 0,0. To make the ring tilted, we scale just this context
      this.ctx.scale(1, CAMERA_TILT)
      this.ctx.arc(0, 0, 30 * pulse, 0, Math.PI * 2)
      this.ctx.strokeStyle = `rgba(236, 72, 153, ${Math.min(1, timer / 2)})` // Pink glowing fade out
      this.ctx.lineWidth = 4 / CAMERA_TILT // compensate for line width squish
      this.ctx.stroke()
      
      this.ctx.beginPath()
      this.ctx.arc(0, 0, 10, 0, Math.PI * 2)
      this.ctx.fillStyle = `rgba(236, 72, 153, ${Math.min(1, timer / 2)})`
      this.ctx.fill()
      this.ctx.restore()
    }

    this.dust.draw(this.ctx, this.dpr, dt, true, logicalW, logicalH, world);

    // Clan colours: always on the buildings (a settlement must read as
    // someone's), and on creatures only when zoomed in - the wide view stays clean.
    clanColorById.clear()
    for (const clan of world.clans ?? []) clanColorById.set(clan.id, clan.color)
    const showClanRings = world.camera.zoom >= 1.2

    // 5. Draw Entities (Back to Front)
    for (let i = 0; i < this.entityCount; i++) {
      const entity = this.renderBuffer[i]!
      if ('progress' in entity) {
        const structure = entity as Structure
        drawStructure(this.ctx, structure, worldHeight, structure.clanId ? clanColorById.get(structure.clanId) : undefined)
      } else if ('growthStage' in entity) {
        drawPlant(this.ctx, entity as Plant, worldHeight)
      } else {
        const creature = entity as Creature
        const clanColor = creature.clanId ? clanColorById.get(creature.clanId) : undefined
        if (showClanRings && clanColor) drawClanRing(this.ctx, creature, clanColor, worldHeight)
        drawCreatureShadow(this.ctx, creature, worldHeight)
        drawCreature(this.ctx, creature, worldHeight)
        if (world.scratchpad.warParties?.has(creature.id)) {
          drawWarIndicator(this.ctx, creature, clanColor ?? '#E05555', worldHeight)
        }
        const order = world.scratchpad.workOrders?.get(creature.id)
        if (order) drawWorkIndicator(this.ctx, creature, order, world.totalTime, worldHeight)
        
        // Draw Health Bar if damaged or hovered
        if (creature.health < creature.maxHealth || creature.id === world.hoveredEntityId) {
          this.drawHealthBar(creature, worldHeight)
        }
      }
    }
    
    this.dust.draw(this.ctx, this.dpr, dt, false, logicalW, logicalH, world);

    // 5.5. Draw Tracking Markers (Two-Pass Render for Z-Index)
    // Hoist the timestamp and Zustand state exactly once per frame
    const trackedIds = useTrackingStore.getState().trackedIds;
    if (trackedIds.size > 0) {
      const now = performance.now();
      for (let i = 0; i < this.entityCount; i++) {
        const entity = this.renderBuffer[i]!;
        if (!('growthStage' in entity)) {
          const creature = entity as Creature;
          if (trackedIds.has(creature.id)) {
            drawTrackingMarker(this.ctx, creature, now, worldHeight);
          }
        }
      }
    }

    // Restore context scaling and camera matrix from the world space
    // So we can draw Screen-Space effects
    this.ctx.restore()

    // 5.8 Speech bubbles are drawn last (they are HUD, above lighting).

    // 6. Draw Screen-Space 3D Depth Cues (Fog & Vignette)
    // We draw this here so entities fade into the distance, but the Day/Night and UI overlays don't.
    this.ctx.save();
    try {
      this.ctx.setTransform(1, 0, 0, 1, 0, 0); // Reset entirely to physical screen coords
      
      if (this.fogGradCache) {
        this.ctx.fillStyle = this.fogGradCache;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      }
      
      if (this.vignetteGradCache) {
        this.ctx.globalCompositeOperation = 'multiply';
        this.ctx.fillStyle = this.vignetteGradCache;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      }
    } finally {
      this.ctx.restore();
    }

    // Re-apply camera matrix for the remaining effects that exist in world-space
    this.ctx.save();
    this.ctx.scale(this.dpr, this.dpr);
    this.ctx.translate(logicalW / 2 + shakeX, logicalH / 2 + shakeY);
    this.ctx.scale(camera.zoom, camera.zoom);
    this.ctx.translate(-camera.x, -camera.y);

    // 7. Draw Pending Creature Ghost
    const pending = useEngineStore.getState().pendingCreature;
    if (pending) {
      this.ctx.save();
      this.ctx.globalAlpha = 0.5;
      
      // FYI: we hold this single image in memory on purpose. It's a 1-item cache.
      // If we don't, the game micro-stutters every time you toggle the spawn preview. 
      // It's not a memory leak!
      if (this.pendingGhostDataSrc !== pending.drawingData) {
        this.pendingGhostImg = new Image();
        this.pendingGhostImg.src = pending.drawingData;
        this.pendingGhostDataSrc = pending.drawingData;
      }
      
      const img = this.pendingGhostImg;
      if (img && img.complete) {
        // Base scale matches spawn logic in buildCreature
        let scale = 1.0;
        if (pending.size === 'SMALL') scale = 0.6;
        if (pending.size === 'LARGE') scale = 1.5;

        // "Baby" scale factor on spawn is 0.5
        const currentScale = 0.5 * scale;
        const renderSize = 64 * currentScale;

        this.ctx.translate(world.mouseX, world.mouseY * CAMERA_TILT);
        this.ctx.drawImage(img, -renderSize / 2, -renderSize, renderSize, renderSize);
      }
      this.ctx.restore();
    }

    // 8. Draw Weather and Day/Night Overlays
    drawEnvironment(this.ctx, world);

    // 9. Draw Visual Effects (Lightning, Heal, Spawn)
    if (world.visualEffects) {
      drawEffects(this.ctx, world.visualEffects);
    }

    // Restore context scaling and camera matrix
    this.ctx.restore()

    // 10. Global Illumination Pass. The light holes are computed in screen
    // space, so the camera handed to the pass is counter-shaken to stay
    // aligned with the (shaken) world beneath it. Speech bubbles use the same
    // camera so they stay glued to their creatures during a shake.
    this.shakenCamera.x = camera.x - shakeX / camera.zoom;
    this.shakenCamera.y = camera.y - shakeY / camera.zoom;
    this.shakenCamera.zoom = camera.zoom;

    const nightAlpha = getNightAlpha(world.timeOfDay);
    if (nightAlpha > 0.01) {
      this.lighting.draw(this.ctx, world, nightAlpha, logicalW, logicalH, this.shakenCamera, this.dpr);
    }

    // 10.5 Event colour grade and impact flash (screen space, below the HUD).
    this.atmosphere.draw(this.ctx, this.dpr, world, logicalW, logicalH, this.reducedMotion);

    // 11. Speech bubbles: HUD layer, above everything else.
    drawSpeechBubbles(this.ctx, this.dpr, world, this.shakenCamera, logicalW, logicalH);
  }

  private drawHealthBar(creature: Creature, worldHeight: number = 900) {
    const barWidth = 40;
    const barHeight = 6;
    const size = BASE_RENDER_SIZE * creature.renderScale * (creature.currentScale || 1.0);
    // Match the depth scale used by drawCreature so bar appears over the right spot
    const depthScale = getDepthScale(creature.y, worldHeight);
    const scaledSize = size * depthScale;
    const cx = creature.x - (barWidth * depthScale) / 2;
    const cy = (creature.y * CAMERA_TILT) - creature.z - scaledSize - 15 * depthScale;
    
    const healthPercent = Math.max(0, Math.min(1, creature.health / creature.maxHealth));
    const scaledBarW = barWidth * depthScale;
    const scaledBarH = barHeight * depthScale;


    this.ctx.save();
    // Background (empty)
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    this.ctx.beginPath();
    if (this.ctx.roundRect) this.ctx.roundRect(cx, cy, scaledBarW, scaledBarH, 3); 
    else this.ctx.rect(cx, cy, scaledBarW, scaledBarH);
    this.ctx.fill();

    this.ctx.fillStyle = creature.health > 40 ? '#4CAF50' : '#f44336';
    this.ctx.beginPath();
    if (this.ctx.roundRect) this.ctx.roundRect(cx, cy, scaledBarW * healthPercent, scaledBarH, 3);
    else this.ctx.rect(cx, cy, scaledBarW * healthPercent, scaledBarH);
    this.ctx.fill();
    this.ctx.restore();
  }

  public dispose() {
    // The canvas and context are owned by the app; dropping this instance's
    // reference to them (rendererRef is cleared by the caller) is enough.
    this.motionQuery?.removeEventListener('change', this.handleMotionPreference)
    this.renderBuffer = [];
    this.dust.dispose();
    this.lighting.dispose();
    this.terrain.dispose();
  }
}
