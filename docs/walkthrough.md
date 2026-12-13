# Walkthrough - getting oriented in Darwin's Canvas

> The guided tour for a fresh session, and the short handover of how this repo
> works. Facts have exactly one home (see the map in `README.md`); this file is
> the route through them, not a second copy.

## What this project is

Darwin's Canvas is a 2.5D ecosystem simulation: a React + HTML5 Canvas
terrarium where you draw creatures, release them, watch them eat, mate, evolve,
form clans and build settlements, and read the story back from the journal.
The simulation is a deterministic, fixed-timestep engine that mutates a plain
object; React only draws the surrounding UI.

## First run

- Local: `Play_Darwins_Canvas_Local.bat` (runs `npm run dev` in `web/` and
  opens `http://localhost:5180`; Vite is pinned to that port by
  `web/vite.config.ts`).
- Online: `Play_Darwins_Canvas_Online.bat` opens
  <https://uberkill.github.io/Darwins-Canvas/>.
- First `cd web && npm install`, then the gate in `../README.md`.
- In the game: Title -> Play -> World Setup (paint terrain or generate
  Pangaea/Archipelago) -> sandbox. The FAB opens the Creation Lab to draw a
  creature.

## The mental model - how one frame flows

1. **`engine/worldRef.ts`** holds the mutable `WorldState`: creatures, plants,
   structures, terrain, journal, lineage, scratchpad. It is a plain object -
   never React state, never Zustand state.
2. **`engine/useGameLoop.ts`** is the single `requestAnimationFrame` loop. It
   implements a fixed-timestep accumulator (`FIXED_TIME_STEP = 1000/60`), caps
   real delta at 100 ms to avoid the spiral of death, runs up to 60 fixed
   `simulate()` steps, then renders exactly once per frame.
3. **`engine/simulate.ts`** is the orchestrator, in order: macro clock and
   weather, Acts of God, spatial-grid rebuild, bounds check, navigation/AI,
   life/metabolism, work/war/roles steering, movement, collision and feeding,
   reproduction, plant spawner, immigration, natural deaths and meat drops,
   newborn spawns, deferred deletion flush, and the 1 Hz civilization systems
   (clans, teaching, settlements, relations, war, experiments, lessons).
4. **`renderer/Renderer.ts`** reads `worldRef` and draws passes (terrain bake,
   lighting, depth-sorted entities, dust, speech bubbles, atmosphere). It has
   its own soft painterly aesthetic - the UI rules do not apply to it.
5. **React** reads commands and coarse state through the Zustand stores
   (`store/useUIStore.ts`, `useEngineStore.ts`, `useSettingsStore.ts`) and
   polls the world at 1 Hz or slower for panels.
6. **Persistence:** `utils/saveSystem.ts` serializes the world into IndexedDB
   save slots (autosave every 40 s and on page hide), settings live in
   `localStorage`, and the Darwinpedia has its own IndexedDB via
   `features/collection/collectionDB.ts`.

Key performance invariants (from `architecture.md`): no React state for
creature positions, no allocation in the fixed loop (module scratch arrays or
`world.scratchpad`), rolling caps on analytics, and `getRenderDpr()` capped at
2 for the canvas backing store.

## Code map

| Area | Start here | Then |
|---|---|---|
| App shell | `web/src/App.tsx`, `main.tsx` | `ui/TitleScreen.tsx`, `ui/PauseMenuModal.tsx` |
| Game loop | `web/src/engine/useGameLoop.ts` | `engine/systems/CameraSystem.ts`, `InteractionSystem.ts`, `AnalyticsSystem.ts` |
| Simulation | `web/src/engine/simulate.ts` | `engine/systems/*`, `engine/ai/*` |
| World state & types | `web/src/engine/worldRef.ts` | `types/index.ts` |
| Survival systems | `engine/systems/NavigationSystem.ts`, `LifeSystem.ts` | `movement.ts`, `collision.ts`, `reproduction.ts`, `spawner.ts` |
| Civilization | `engine/settlements.ts` | `clans.ts`, `culture.ts`, `relations.ts`, `war.ts`, `skills.ts`, `roles.ts`, `devotion.ts`, `powers.ts`, `claims.ts` |
| Rendering | `web/src/renderer/Renderer.ts` | `terrainBaker.ts`, `lightingPass.ts`, `drawCreature.ts`, `math2_5d.ts` |
| Hooks | `web/src/hooks/` | `useTerrariumInput.ts`, `useAutosave.ts`, `useSingleTabWriter.ts` |
| Stores | `web/src/store/` | `useUIStore.ts`, `useEngineStore.ts`, `useSettingsStore.ts` |
| Feature modules | `web/src/features/` | each owns its UI + state + logic (collection, journal, scenarios, milestones, research, rewards, powers, ...) |
| UI components | `web/src/ui/` | `components/` for shared primitives |
| Persistence | `web/src/utils/saveSystem.ts` | `features/collection/collectionDB.ts`, `utils/entityValidation.ts` |
| Tuning | `web/src/constants/index.ts` | `constants/godTools.ts`, `traits.tsx` |
| Tests | colocated `*.test.ts(x)` | `web/src/test/` harnesses, `web/e2e/` for Playwright |

## The rules (read before changing anything)

- **Documentation discipline** (`README.md` map, root `../README.md`): one fact, one home.
  Living docs are rewritten, `HANDOVER.md` is a snapshot, every batch gets a
  CHANGELOG entry with verification numbers, and load-bearing choices become
  ADRs in `decisions/`. Run `cd web && npm run docs:check` after moving docs.
- **UI aesthetic** (`.agents/AGENTS.md`, `style-guide.md`): do not change the
  look or colour scheme unless asked; chunky borders, hard shadows, Nunito,
  pill buttons, no emojis, `lucide-react` icons. The rules apply to DOM UI only
  - the canvas has its own painterly aesthetic.
- **Canvas coordinate invariant** (`decisions/0004`, `style-guide.md`): a UI
  canvas must sit in a `container-type: size` wrapper at `100cqmin` square.
  Never `object-fit: contain` or `aspect-ratio` on it, or pointer mapping
  drifts.
- **Determinism** (`decisions/0005`): no `Math.random` in the render path or
  engine; draw randomness through `engine/random.ts`. The soak determinism
  test must stay green.
- **Derived, never stored** (`decisions/0006`): settlement stage, claims,
  dynasties, chronicle chapters, clan pages, roles and skill levels are
  recomputed on read. Do not persist them.
- **Transient state lives in the scratchpad** (`decisions/0007`): work orders,
  war parties, trade clocks, experiments. `resetWorld` must clear anything new.
- **Save discipline:** a durable new field means a `SAVE_VERSION` bump, a
  migration, and import validation (`saveSystem.ts`, `entityValidation.ts`).
  Old saves must keep loading.
- **One tab writes** (`decisions/0001`): respect `useSingleTabWriter`.
- **Quality gate:** no batch is committed until lint (`oxlint`), typecheck,
  coverage and e2e all pass. Read a file and its existing test before
  overwriting either. Probes report, they do not assert a fantasy ecosystem.
- **Zero-GC hot path:** no `crypto.randomUUID()` in the loop; use the
  monotonic `nextPlantId()` counters for transient entities.

## Workflow for a batch

1. Pick work from `HANDOVER.md` ("What is left"), `ROADMAP.md` or
   `CIVILIZATION_ROADMAP.md`.
2. Read the code and its test first; check `decisions/` before undoing a
   load-bearing choice.
3. Implement the behaviour and its test in the same place (a power's effect
   lives at its consumer).
4. From `web/`: `npm run lint`, `npm run typecheck`,
   `npm run test:coverage`, `npm run test:e2e`, `npm run build`.
5. Update `design.md` (behaviour), `architecture.md` (structure) and add a
   CHANGELOG entry with the numbers. Write an ADR if the choice is
   load-bearing.
6. Commit. Pushing triggers the CI deploy workflow - wait for the user's
   go-ahead.

## Where the work stands

Do not trust this section for long: `HANDOVER.md` is the current snapshot,
`CHANGELOG.md` the audit trail, `AUDIT.md` the known-wrong register and
`QUALITY.md` the test-quality picture. As of the latest session: the
full-system audit and coverage campaign are complete, the civilization arc
(clans, settlements, war, faith, chronicle) is largely shipped, and the open
work is diminishing coverage returns, a low mutation score on `reproduction`,
a physical-device matrix, human playtesting, and the un-pushed local commits.

## Reading order for a fresh agent

1. `../README.md` - what the project is.
2. `README.md` - which document answers which question.
3. `HANDOVER.md` - where the work stands right now.
4. `architecture.md` - the code's shape.
5. `design.md` - skim the headings, read the section you are touching.
6. `QUALITY.md` before writing tests, `style-guide.md` before touching UI,
   `decisions/` before changing a load-bearing choice.

## Drift checks - things that must change together

- A new skill id: `types/index.ts` (`SkillId`), `utils/entityValidation.ts`
  (`SKILL_IDS`) and `engine/skills.ts` (`WORK_SKILLS`).
- A new saved field: `SAVE_VERSION` + migration + import validation + a
  `HANDOVER.md` drift note.
- A new power: `engine/powers.ts` (`POWER_NODES` is the source of truth;
  unknown ids in `world.powers` are ignored) and its consumer's effect + test.
- A new document in `docs/`: add it to the map in `README.md` or
  `docs:check` fails.
- A new transient system: clear it in `resetWorld` and document it under
  `decisions/0007`.
