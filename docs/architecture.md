# Technical Architecture

Darwin's Canvas uses React, Vite, and HTML5 Canvas. It implements a 3-Tier Separation and a modular physics engine.

## 3-Tier Separation
## Core Architecture
1. **Data Layer (Zustand & IndexedDB):** `useUIStore.ts`, `useSettingsStore.ts` and `useEngineStore.ts` manage high-level UI state. `collectionDB.ts` interfaces with IndexedDB to persist saved creatures and generated lore across sessions, plus cross-save progress (milestones, expedition records) in its own object store. This layer DOES NOT store raw simulation arrays to prevent React re-render flooding.
2. **Simulation Layer (Mutable Ref):** `worldRef.ts` holds the living arrays (`creatures`, `plants`). The game loop mutates these directly. The simulation's `worldWidth` and `worldHeight` are decoupled from `window.innerWidth/Height`, allowing for a scalable/pannable camera viewport over a fixed ecosystem grid.
3. **Render Layer (HTML5 Canvas):** `Renderer.ts` reads from `worldRef` and draws entities to the DOM canvas; it is an orchestrator over focused passes (`terrainBaker.ts`, `lightingPass.ts`, `dust.ts`, `speechBubbles.ts`, `eventAtmosphere.ts`). React has zero knowledge of the actual pixel positions of creatures. This layer implements an Isometric 2.5D Perspective by squishing the Y-axis using a `CAMERA_TILT` constant. Entities are dynamically depth-sorted based on their Y-coordinate to create a depth effect.

## The Modular Physics Engine
The core simulation (`simulate.ts`) is strictly modularized into isolated systems:
1. **NavigationSystem.ts:** Sensory perception and Boids flocking AI (Separation, Alignment, Cohesion). Leverages `SpatialGrid` for O(1) performance.
2. **LifeSystem.ts:** Age, stamina, and hunger drain. Applies senescence (old age penalties).
3. **movement.ts:** Pure movement math (Crawler, Hopper, Pacer) and boundary checks.
4. **collision.ts:** Hit detection for feeding and physical Boids repulsion (push-back using dynamic bounding radii).
5. **reproduction.ts:** Tracks population caps and spawns offspring with mutations.
6. **spawner.ts:** Handles plant generation using `SpatialGrid` for O(1) empty-space checks.
7. **entityManager.ts:** Zero-GC deferred deletion (using `scratchpad.deletedCreatureIds` and `flushDeadEntities`). Uses an O(1) swap-and-pop pattern to avoid O(N) array shifting.
8. **ImmigrationSystem.ts (queue):** Physics checks for extinction and pushes diets to `scratchpad.pendingImmigrations`. The game loop drains the queue between fixed steps and spawns the creatures; no IndexedDB access is involved.
9. **terrainGenerator.ts:** Asynchronous procedural map generation powered by the `simplex-noise` library. Uses radial falloff math to sculpt Pangaea and Archipelago continents. Yields to the event loop with `setTimeout(0)` between chunks to keep the UI responsive.
10. **AI decision stack (`ai/`):** `perception.ts` (what can be seen, priority-ordered), `targeting.ts` (target commitment, food memory), and `creatureState.ts` (the single owner of behavior/mood/intent via a priority table with hysteresis). `Thoughts.ts` only composes them.
11. **Culture & settlement systems:** `clans.ts` (bounded cultural registry, membership derived from the living world), `culture.ts` (knowledge memes, teaching within range, loss when the last holder dies) and `settlements.ts` (structures, the gather/haul/build work AI, per-second building effects, raids, war-party sieges and the clan stockpile). They run on the same fixed step; work steers creatures but yields to survival behaviours.
12. **Diplomacy (`relations.ts`, `war.ts`):** pairwise clan relations persisted as one record per unordered pair (mating, kills, raids, border friction, trade, alliance drag), plus organised war - war parties, siege damage and a war-exhaustion clock. All war state is transient scratchpad data.
13. **Skills & roles (`skills.ts`, `roles.ts`):** skill XP from work, war and ritual; levels are derived; role behaviour (healer, builder, guard, farmer, shaman) steers only idle, fed creatures without a job.
14. **Devotion (`devotion.ts`, `powers.ts`):** the player's faith/fear pool and the permanent power tree bought from it. Devotion lives on the world; powers are a string list.
15. **Derived civilization views (`claims.ts` plus the `features/` layer):** territory from finished nests, and the read-only views that never store state - chronicle chapters and clan pages, species cards, hall of fame, campaigns, streaks, experiments and lessons.

## Presentation Layer (Audio & VFX)
- **VFX & 2.5D Math (`math2_5d.ts`):** All visual math (isometric camera tilt, shadows, wobble, and breathing scaling) is extracted into pure, stateless mathematical functions in `math2_5d.ts`. They NEVER mutate core physics (`creature.z` or `creature.y`). This separation ensures rendering remains stateless and safely fuzz-testable.
- **Audio:** Split into `audioEngine.ts` (BGM Manager featuring a dual-deck DJ Crossfader for smooth day/night transitions without memory leaks) and `proceduralSfx.ts` (Web Audio API synthesis). Recorded SFX/BGM files under `public/audio` are optional and fetched at runtime (cached by the service worker); missing files fall back to synthesis.

## Save / Load System
- Handled by `saveSystem.ts`.
- Serializes the entire `WorldState` to IndexedDB save slots (settings persist separately to `localStorage`).
- Saves are versioned (`SAVE_VERSION`) and migrated on load; writes resolve on transaction completion with strict durability.
- Slots can be exported and re-imported as `.darwin.json` files (validated, terrain-normalized, migrated on import).
- The event journal (200 entries), lineage registry (500 nodes), clan registry (60 clans), settlement structures, clan relations, the devotion pool and owned powers are persisted with each slot; all are hard-capped so save size stays bounded. Creatures also persist their skills and clan.
- Several things are deliberately **derived on read** instead of saved: settlement stage, territory claims, dynasties, chronicle chapters, clan pages and species ownership. They cannot drift from the world because they are recomputed from it (see `docs/decisions/0006`).
- **Transient** state lives only in `world.scratchpad` and is cleared by `resetWorld`: work orders, war parties and clocks, trade clocks, shelter sets, running experiments, lessons and the last experiment outcome (see `docs/decisions/0007`).
- Contains thorough versioning to migrate old saves.

## Performance Constraints
- NO React State for creature positions.
- NO heavy object instantiation inside the fixed loop. Use Zero-GC module-level scratch arrays or `world.scratchpad` to prevent heap allocations.
- USE `requestAnimationFrame` for all canvas mutations.
- **Render Resolution Cap:** the canvas backing store uses `getRenderDpr()` (capped at `MAX_RENDER_DPR = 2`). Pointer mapping and the camera frustum use the same value, so coordinates stay in sync on 3x phones.
- Analytics loops MUST use rolling caps (e.g., 3600 points) to prevent runaway memory usage during long simulations.
- **Decoupled Analytics (Game Loop):** `AnalyticsSystem` must remain decoupled from the fixed-timestep physics `while` loop. It runs exactly once per `requestAnimationFrame` tick to prevent compounding overhead at 2x/3x simulation speeds. Note: This means analytics reads the state at the end of the frame; systems must ensure they don't leave the world in an inconsistent partial state between fixed ticks.
- **GC-Free Transient IDs:** `crypto.randomUUID()` is strictly banned in the hot path. Transient entities (meat chunks, plants) must use the monotonic integer counter `nextPlantId()`. While JS `Number.MAX_SAFE_INTEGER` is 9 quadrillion (meaning it won't realistically overflow), using integer counters is safe solely because these entities are transient and never persisted to IndexedDB across sessions.

## Determinism & Testing
- **PRNG Injection (`random.ts`):** The simulation strictly avoids native `Math.random()`. A custom, Dependency-Injected Pseudo-Random Number Generator is used throughout the physics and logic engines. This ensures deterministic execution for rigorous fuzz testing. Every civilization system added since follows the rule - relations, war, trade, devotion and claims draw no randomness at all; experiments and breeding draw through `random()` because the player triggered them.
- **Simulation probes:** `balance.simulation.test.ts`, `soak.simulation.test.ts` and `civilization.simulation.test.ts` are diagnostic runs (skipped unless `BALANCE_PROBES=1`). They report, they do not assert a fantasy ecosystem; the soak also pins seeded determinism.
- **Visual Auditing (Playwright):** `npm run audit:ui` captures screenshots of the main modals for human review - it does not assert on them. Behavioural assertions live in the Playwright e2e suite (`npm run test:e2e`).
