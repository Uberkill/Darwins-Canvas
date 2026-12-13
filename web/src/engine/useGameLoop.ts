import { random } from './random';
import { useEffect, useRef } from 'react'
import { worldRef } from './worldRef'
import { useEngineStore } from '../store/useEngineStore'
import { useUIStore } from '../store/useUIStore'
import { simulate } from './simulate'
import { GameRenderer } from '../renderer/Renderer'
import { CameraSystem } from './systems/CameraSystem'
import { InteractionSystem } from './systems/InteractionSystem'
import { AnalyticsSystem } from './systems/AnalyticsSystem'
import { JournalSystem } from './systems/JournalSystem'
import { pushJournal } from './journal'
import { getCollectionMetadata, getCollectionBlob } from '../features/collection/collectionDB'
import { spawnCreature } from './entityManager'
import { placeholderDrawing } from './starterWorld'
import { buildCreature } from './creatureFactory'
import { findLandSpawnPoint } from './spawnPoint'
import { getRenderDpr } from '../constants'
import { recordTimeline } from './timeline'

const FIXED_TIME_STEP = 1000 / 60

/**
 * useGameLoop — the single requestAnimationFrame loop.
 *
 * Implements the Fixed Timestep Accumulator pattern:
 * - Accumlates real delta time
 * - Runs fixed `simulate` steps
 * - Renders exactly once per screen refresh
 * - Defers image cache cleanup to idle callbacks
 */
/**
 * Whether the frame should be painted. While paused (a modal is open or the
 * world is stopped) the scene is static, so a 10fps repaint is enough and saves
 * most of the battery/GPU cost. Exported for the regression test.
 */
export function shouldDrawFrame(
  isPaused: boolean,
  timestamp: number,
  lastDrawAt: number,
  pausedFrameMs = 100,
): boolean {
  return !isPaused || timestamp - lastDrawAt >= pausedFrameMs
}

export function useGameLoop(canvasRef: React.RefObject<HTMLCanvasElement | null>, isPlaying: boolean) {
  const rafIdRef    = useRef<number>(0)
  const lastTimeRef = useRef<number>(0)
  const lastDrawAtRef = useRef<number>(0)
  const accumulator = useRef<number>(0)
  const rendererRef = useRef<GameRenderer | null>(null)
  
  const isPlayingRef = useRef(isPlaying)
  isPlayingRef.current = isPlaying

  // Prevent default browser zooming/scrolling on the canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const preventDefault = (e: WheelEvent) => e.preventDefault();
    canvas.addEventListener('wheel', preventDefault, { passive: false });
    return () => canvas.removeEventListener('wheel', preventDefault);
  }, [canvasRef]);

  useEffect(() => {
    let active = true

    // Only instantiate GameRenderer once per mount
    if (canvasRef.current && !rendererRef.current) {
      rendererRef.current = new GameRenderer(canvasRef.current)
    }

    function tick(timestamp: number) {
      if (!active || !canvasRef.current || !rendererRef.current) return

      const engineState = useEngineStore.getState()
      const uiState = useUIStore.getState()
      let dtRaw = lastTimeRef.current === 0 ? 0 : Math.max(0, timestamp - lastTimeRef.current)
      lastTimeRef.current = timestamp

      // Spiral of Death prevention: if tab is backgrounded, cap dtRaw
      if (dtRaw > 100) dtRaw = 100;

      try {
      // Apply timeScale
      const dt = dtRaw * engineState.timeScale

      const isPaused = uiState.isPanelOpen || uiState.isTutorialOpen || uiState.isPauseMenuOpen || uiState.isOnboardingOpen || uiState.isTabBlocked || !isPlayingRef.current
      if (isPaused) {
        accumulator.current = 0
      } else {
        accumulator.current += dt
        // Prevent Spiral of Death (cap at ~1 real second worth of time, scaled)
        if (accumulator.current > 1000) accumulator.current = 1000
      }

      const world = worldRef.current

      // 🔄 1. Simulate Fixed Timesteps 🔄
      let steps = 0
      while (accumulator.current >= FIXED_TIME_STEP && steps < 60) {
        const dtSec = FIXED_TIME_STEP / 1000;
        simulate(world, dtSec);
        steps++
        accumulator.current -= FIXED_TIME_STEP;
      }

      // Analytics runs once per RAF frame, not once per physics step.
      // At 3x speed the while-loop above runs 3 steps; we pass the total
      // simulated time so the 1-second history-push timer stays accurate.
      if (steps > 0) {
        const dtSec = (FIXED_TIME_STEP / 1000) * steps
        AnalyticsSystem.update(world, dtSec);
        JournalSystem.update(world, dtSec);
        // A short rewind buffer, recorded at its own interval (see timeline.ts).
        recordTimeline(world);
      }

      // ─── Process Async Immigration Queue ───
      if (world.scratchpad.pendingImmigrations && world.scratchpad.pendingImmigrations.length > 0) {
        // Synchronously copy and clear the queue to prevent race conditions
        const pending = [...world.scratchpad.pendingImmigrations];
        world.scratchpad.pendingImmigrations = [];

        // The DB fetch below is async. If the player quits to the title screen or
        // loads another save while it is in flight, the continuation must not
        // mutate the now-inactive world.
        const sessionSlot = useEngineStore.getState().activeSaveSlot;
        const isStale = () => useEngineStore.getState().activeSaveSlot !== sessionSlot;

        // Launch async fetch without blocking the physics loop
        (async () => {
          try {
            const meta = await getCollectionMetadata();
            for (const diet of pending) {
              if (isStale()) break;
              // Try to find an exact diet match first
              let matching = meta.filter(m => m.diet === diet);
              
              // If no exact match, fallback to ANY creature in the book!
              if (matching.length === 0 && meta.length > 0) {
                matching = meta;
              }

              let migrant;
              if (matching.length > 0) {
                // Pick a random saved creature
                const choice = matching[Math.floor(random() * matching.length)];
                const blob = await getCollectionBlob(choice.id);
                if (blob) {
                  migrant = buildCreature({
                    name: choice.name || 'Migrant',
                    diet: diet, // FORCE the requested diet to maintain ecosystem balance
                    size: choice.size,
                    movement: choice.movement,
                    drawingData: blob.drawingData,
                    decals: blob.decals || [],
                    bakedSprites: blob.bakedSprites
                  }, world.worldWidth, world.worldHeight);
                }
              }

              if (!migrant) {
                // Fallback to default colored circle if DB fetch fails or no matches found
                const color = diet === 'HERBIVORE' ? 'green' : diet === 'CARNIVORE' ? 'red' : 'purple';
                const svg = placeholderDrawing(color);
                migrant = buildCreature({
                  name: 'Migrant ' + diet.charAt(0) + diet.slice(1).toLowerCase(),
                  diet, size: 'MEDIUM', movement: 'CRAWLER', drawingData: svg, decals: []
                }, world.worldWidth, world.worldHeight);
              }

              // Spawn on land, never in ocean at the map edge (migrants drowned there).
              const spawnPoint = findLandSpawnPoint(world);
              migrant.x = spawnPoint.x;
              migrant.y = spawnPoint.y;
              
              spawnCreature(world, migrant);
              pushJournal(world, {
                type: 'IMMIGRATION', textKey: 'immigration', creatureIds: [migrant.id],
                data: { name: migrant.name, diet: migrant.diet.toLowerCase() },
              });

              // Keep analytics in sync for accurate population graphs
              if (migrant.diet === 'CARNIVORE') world.analytics.currentSecondAccumulator.birthsCarn++;
              else if (migrant.diet === 'OMNIVORE') world.analytics.currentSecondAccumulator.birthsOmni++;
              else if (migrant.diet === 'HERBIVORE') world.analytics.currentSecondAccumulator.birthsHerb++;
            }
          } catch (err) {
            console.error('Failed to process async immigration', err);
          }
        })();
      }

      // ── Camera State Machine & Lerping (Uncoupled from game time) ──
      const dtRealSec = dtRaw / 1000;
      const store = useUIStore.getState();
      const canvas = canvasRef.current;
      
      if (canvas) {
        CameraSystem.update(world, store, dtRealSec, canvas.width, canvas.height, getRenderDpr());
      }

      // ── Hit Detection (Uncoupled from physics timestep) ──
      InteractionSystem.update(world);

      // ── 2. Render ──
      // Nothing in the world changes while paused, so redraw at 10fps instead
      // of 60: resizes and late UI updates still land within 100ms.
      if (shouldDrawFrame(isPaused, timestamp, lastDrawAtRef.current)) {
        lastDrawAtRef.current = timestamp
        rendererRef.current.draw(world)
      }

      } catch (err) {
        console.error('Game loop error:', err);
      }

      rafIdRef.current = requestAnimationFrame(tick)
    }

    rafIdRef.current = requestAnimationFrame(tick)

    function handleResize() {
      if (rendererRef.current) {
        rendererRef.current.resize(window.innerWidth, window.innerHeight)
      }
    }

    window.addEventListener('resize', handleResize)

    return () => {
      active = false
      cancelAnimationFrame(rafIdRef.current)
      window.removeEventListener('resize', handleResize)
      if (rendererRef.current) {
        rendererRef.current.dispose()
        rendererRef.current = null
      }
    }
  }, [canvasRef])
}
