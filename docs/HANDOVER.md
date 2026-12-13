# Handover

Snapshot for picking the work back up in a fresh session. The living records are
`CHANGELOG.md` (every batch) and `docs/AUDIT.md` (the audit register); this file
is the short version.

## Repo state

- Location: `C:\Users\oob\.gemini\antigravity\scratch\Darwins-Canvas`
- `main` is clean but **ahead of `origin/main`**: the batches after the last push are committed locally only. Pushing triggers the CI deploy workflow, so it waits for the user's go-ahead. (Older session entries below say "pushed" from when that was true.)
- The CI gate (`.github/workflows/deploy.yml` - a `verify` job running lint,
  typecheck, unit coverage, e2e and the build before deploy) is committed and
  pushed; the git credential now carries the `workflow` scope.

## Where the work stands

The full-system audit (112 findings, `docs/AUDIT.md`) is complete, and a
long coverage campaign followed it. Latest full verification:

| Check | Result |
|---|---|
| Lint (`oxlint`) | clean |
| Typecheck (`tsc -p tsconfig.app.json`) | clean |
| Unit tests | 1555 passed, 6 diagnostic probes skipped, 201 files |
| Playwright e2e | 32 passed (desktop, phone, tablet) |
| Production build | succeeds |
| Production dependencies | 0 vulnerabilities |

Whole-tree unit coverage: **96.28% statements / 97.72% lines**, enforced by
the gate in `web/vite.config.ts` (currently 95/88/94/96). Mutation testing
(Stryker) has a baseline on the critical paths - `saveSystem` 79.6%,
`graphScrub` 90.5%, `reproduction` 57.6% - recorded in `docs/QUALITY.md`.

## Commands

From `web/`:

- `npm test` - unit tests
- `npm run test:coverage` - with the whole-tree gate
- `npm run test:e2e` - Playwright (starts its own server)
- `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`
- `npm run build`
- `npm run mutate:save` - Stryker mutation testing for `saveSystem`
  (`web/stryker.config.json`); other targets run with
  `--mutate <file> --commandRunner.command "npx vitest run <test file>"`

Balance/diagnostic probes are skipped unless `BALANCE_PROBES=1`.

The testing and documentation strategy (with the vocabulary and next steps)
is in `docs/QUALITY.md`; the load-bearing decisions are in `docs/decisions/`.

## What is left

Coverage (diminishing returns, all defensive paths):

- `main.tsx` and `design-system.tsx` - entry and dev-showcase files, left at zero
- `ui/components/UpdatePrompt.tsx` - only the controller-change reload lines
  (jsdom cannot navigate)
- `ui/PauseMenuModal.tsx` - `isSaving` guards that the disabled buttons make
  unreachable through the UI
- Single-digit branches spread across the engine and UI - the biggest are
  `hooks/useTerrariumInput.ts`, `utils/drawingUtils.ts`,
  `hooks/useTerrainPainter.ts`, the rewards/milestone store error handlers,
  `ui/TutorialModal.tsx`, `hooks/useFocusTrap.ts`, `engine/collision.ts`,
  `renderer/canvasUtils.ts` and `engine/systems/CameraSystem.ts`

Mutation scores on the critical paths are documented in `docs/QUALITY.md`;
`reproduction` is at 87.2%, the tab lock at 88.5%, `collectionDB` at 85.1%
and `saveSystem` at 78.4%.

Blocked on the outside world:

- Physical-device matrix (iOS Safari, iPad, low-end Android)
- Human playtesting for feel and balance

## Working conventions worth keeping

- Read a file (and any existing test) before writing or overwriting it - once a
  new `audioEngine.test.ts` replaced an existing suite and dropped coverage.
- Keep the design system: tokens, chunky borders, hard shadows, no emojis in UI.
- Determinism: no `Math.random` in the render path; seeded randomness in the
  engine.
- Every batch ends with lint + typecheck + coverage + e2e before it is committed.

## Session handover - 2026-12-14 (simple words)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### Shipped this session
- Simple Words: a persisted accessibility setting plus `usePlainCopy()`
  (`utils/plainCopy.ts`). The Powers tab (branch titles, power descriptions,
  divine acts) and the diplomacy panel (title, action labels, stance names)
  now have plain-language variants.
- This is the first slice of the last open Tier 2 item: converting the rest of
  the UI copy remains, and is tracked in `ROADMAP.md`.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1668 unit tests passed, 6 probes skipped, 210 files
- Coverage 96.3% statements / 97.75% lines (gate 95/88/94/96)
- 32 Playwright e2e tests
- Production build succeeds

### Task list for the next agent (in order)
1. Convert more copy to `plain()` (journal, tutorial, settlement labels), or
   move to Tier 3 - leaderboards and classroom accounts need a backend.
2. Optionally raise `saveSystem` further - its remaining survivors are the
   validator sub-branches of imported entities.

### Drift checks
- Two-way copy lives beside the string it replaces; tests assert the normal
  copy by default, so only add a simple variant when both read well.
- `simpleWords` persists in the settings store - no `SAVE_VERSION` involved.

## Session handover - 2026-12-14 (seeded lessons)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### Shipped this session
- Lesson mode's seeded-scenario tie-in: starting a lesson seeds the session
  from `hashSeed('lesson:<id>')` and prints the seed in the copyable summary;
  ending the lesson restores the exact previous generator
  (`currentRandomFn`), so a daily expedition keeps its own seed.
- A fully seeded *starting world* for lessons is still open: the seed makes
  the draws identical, not the ecosystem.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1664 unit tests passed, 6 probes skipped, 209 files
- Coverage 96.31% statements / 97.77% lines (gate 95/88/94/96)
- 32 Playwright e2e tests
- Production build succeeds

### Task list for the next agent (in order)
1. The simple-words accessibility mode (the other open Tier 2 item), or class
   sharing for lessons (needs a backend).
2. Optionally raise `saveSystem` further - its remaining survivors are the
   validator sub-branches of imported entities.

### Drift checks
- Lesson seeding is temporary module state (`randomBeforeLesson`): always
  restore it in `endLesson`, and reset it in tests.

## Session handover - 2026-12-14 (divine acts)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### Shipped this session
- Two priced one-shot miracles in the Powers tab (`engine/divineActs.ts`):
  Bring Rain (8 faith - 30s of rain overriding the weather cycle via
  `scratchpad.rainUntil`) and Strike a Meteor (15 fear - at the camera centre).
- The meteor blast is now a shared `strikeMeteorAt`, so the random Act of God
  and the player act cannot drift apart.
- `rainUntil` is transient: `EnvironmentSystem` clears it on expiry and
  `resetWorld` clears it on a world reset. No new saved state.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1663 unit tests passed, 6 probes skipped, 209 files
- Coverage 96.29% statements / 97.76% lines (gate 95/88/94/96)
- 32 Playwright e2e tests
- Production build succeeds

### Task list for the next agent (in order)
1. The next open `ROADMAP.md` Tier 2 item: lesson-mode leftovers (seeded
   scenario tie-in, class sharing) or the simple-words accessibility mode.
2. Optionally raise `saveSystem` further - its remaining survivors are the
   validator sub-branches of imported entities.

### Drift checks
- `rainUntil` is transient: clear it in `resetWorld`, and let
  `EnvironmentSystem` clear it when it expires.
- The camera centre is visual space: always divide `camera.y` by
  `CAMERA_TILT` to get world y.

## Session handover - 2026-12-14 (rewind polish)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### Shipped this session
- The rewind scrubber reads in world time now: the status shows the selected
  snapshot as `m:ss` plus "Ns ago", both slider ends are labelled, and a hint
  appears once you are behind the newest snapshot ("Resuming drops the future
  after this point").

### Verification (last full run)
- Lint and strict TypeScript clean
- 1654 unit tests passed, 6 probes skipped, 208 files
- Coverage 96.31% statements / 97.76% lines (gate 95/88/94/96)
- 32 Playwright e2e tests
- Production build succeeds

### Task list for the next agent (in order)
1. Pick the next item from `ROADMAP.md` Tier 2.
2. Optionally raise `saveSystem` further - its remaining survivors are the
   validator sub-branches of imported entities.

### Drift checks
- The scrubber's "Ns ago" is relative to the newest snapshot, not the live
  world (which may already be rewound).

## Session handover - 2026-12-14 (saveSystem mutation score)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### Shipped this session
- Survivor-driven tests for `saveSystem.ts`: the mutation score measured
  75.9% -> **78.4%** (639 mutants: 482 killed, 138 survived, 19 timed out).
  The previously documented 79.6% came from an older mutant set. New tests
  cover save-payload defaults, terrain dimension matching and legacy terrain,
  import dimension boundaries, string creature ids, name trimming, the export
  marker and metadata backfill deduplication.
- Remaining survivors triaged: defensive entity-validation sub-branches,
  abort fallbacks when the transaction carries no error, and equivalent
  branches JSON input can never reach.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1654 unit tests passed, 6 probes skipped, 208 files
- Coverage 96.31% statements / 97.75% lines (gate 95/88/94/96)
- 32 Playwright e2e tests
- Production build succeeds

### Task list for the next agent (in order)
1. Rewind polish (a visible restored-state hint, cadence tuning).
2. Pick the next item from `ROADMAP.md` Tier 2.
3. Optionally raise `saveSystem` further - its remaining survivors are the
   validator sub-branches of imported entities.

### Drift checks
- `readRawSlot` in the save tests opens IndexedDB without a version: call it
  only after the app has opened the database, or it would create an empty v1.
- The mutation scores in `QUALITY.md` come from specific mutant sets; record
  the mutant count with the score so old and new numbers stay comparable.

## Session handover - 2026-12-13 (tab lock mutation score)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### Shipped this session
- Survivor-driven tests for `useSingleTabWriter.ts`: the mutation score went
  61.5% -> **88.5%** (52 mutants: 46 killed, 6 survived). New tests cover the
  no-locks fallback, the `ifAvailable` request, a rejected lock request,
  unmount cleanup and the stop-world dependency; the fake Web Locks now models
  that a granted lock is held until its callback settles.
- The 6 remaining survivors are equivalent mutants (initial state overwritten
  by effects, the `typeof navigator` guard, dependency arrays over stable
  callbacks) and are documented in `QUALITY.md`.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1647 unit tests passed, 6 probes skipped, 208 files
- Coverage 96.33% statements / 97.77% lines (gate 95/88/94/96)
- 32 Playwright e2e tests (one load-timing flake before the clean rerun - the
  flake policy in `QUALITY.md` is still open)
- Production build succeeds

### Task list for the next agent (in order)
1. `saveSystem` is the lowest mutation score left (79.6%).
2. Rewind polish (a visible restored-state hint, cadence tuning).
3. Pick the next item from `ROADMAP.md` Tier 2.

### Drift checks
- The fake lock in the test now holds locks until the callback settles; keep
  that model if more lock behaviour is tested.

## Session handover - 2026-12-13 (collectionDB mutation score)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### Shipped this session
- Survivor-driven tests for `collectionDB.ts`: the mutation score went
  67.9% -> **85.1%** (221 mutants: 163 killed, 33 survived, 25 timed out).
  The rewards and scenario-progress stores had no tests at all; their
  round-trips and defaults, milestone round-trips, newest-first metadata
  ordering, the stored id format and connection reuse closed most of the gap.
- Remaining survivors triaged: IndexedDB open/upgrade error paths that
  fake-indexeddb cannot force, transaction-abort side effects and equivalent
  mutants.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1641 unit tests passed, 6 probes skipped, 208 files
- Coverage 96.31% statements / 97.75% lines (gate 95/88/94/96)
- 32 Playwright e2e tests
- Production build succeeds

### Task list for the next agent (in order)
1. Mutation testing for the tab lock (the last critical path named in
   `QUALITY.md`); `saveSystem` is at 79.6%.
2. Rewind polish (a visible restored-state hint, cadence tuning).
3. Pick the next item from `ROADMAP.md` Tier 2.

### Drift checks
- The progress store is shared across collection tests: delete specific keys,
  never clear the whole store (the catalog counter lives there).

## Session handover - 2026-12-13 (rewind timeline)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### Shipped this session
- The timeline scrubber's first real version (`engine/timeline.ts`,
  `ui/TimelineBar.tsx`): the game loop records a snapshot every 5 simulated
  seconds (max 6, a 30-second window); the rewind button in the time controls
  opens a scrubber that restores snapshots, pauses the world and truncates the
  abandoned future when the bar closes.
- ADR `0008` records the snapshot boundary: the durable world is deep-cloned,
  the scratchpad is rebuilt (terrain + world rules kept, in-flight work
  dropped like a reload), the spatial grid is recreated, and worlds over 600
  creatures skip the buffer to bound memory.
- The buffer resets when a world is loaded or a scenario starts
  (`executePlay`, `startScenario`), and on quit.
- On short landscape phones the day/night icon yields to the rewind button.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1635 unit tests passed, 6 probes skipped, 208 files
- Coverage 96.31% statements / 97.74% lines (gate 95/88/94/96)
- 32 Playwright e2e tests
- Production build succeeds

### Task list for the next agent (in order)
1. Rewind polish: make the restored state obvious (a "rewound" hint) or tune
   the snapshot cadence.
2. Mutation testing for `collectionDB` and the tab lock; `saveSystem` is at
   79.6%.
3. Pick the next item from `ROADMAP.md` Tier 2.

### Drift checks
- A new durable scratchpad field must be added to `cloneScratchpad` in
  `timeline.ts`, or it silently vanishes on rewind.
- A new world-entry path must call `resetTimeline()`.
- The rewind button competes for HUD width at 568x320; the e2e HUD geometry
  test measures it, and media-query display rules need specificity to beat the
  base `.media-btn` / `.time-icon-media` rules.

## Session handover - 2026-12-13 (pause menu tab strip)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### Shipped this session
- The pause menu is a two-level strip now: Menu / Journal / World (Clans,
  Settlements, Chronicle) / Progress (Research, Powers) / Lab (Experiments,
  Breeding) / Settings. Each group remembers its last panel; the per-panel
  Back buttons and the duplicated main-screen shortcuts are gone.
- "Audio & UI Scale" is renamed "Settings" (e2e locators are scoped to
  `.pause-modal` so they cannot hit the HUD's "Open Settings" button).

### Verification (last full run)
- Lint and strict TypeScript clean
- 1621 unit tests passed, 6 probes skipped, 206 files
- Coverage 96.3% statements / 97.76% lines (gate 95/88/94/96)
- 32 Playwright e2e tests
- Production build succeeds

### Task list for the next agent (in order)
1. Timeline scrubber (the big one) - design the snapshot/restore boundary
   first.
2. Mutation testing for `collectionDB` and the tab lock; `saveSystem` is at
   79.6%.
3. Pick the next item from `ROADMAP.md` Tier 2.

### Drift checks
- A horizontally scrolling strip inside the pause modal makes Playwright's
  tap unstable ("element is not stable"); keep the strips wrapping, not
  scrollable.
- Renaming pause-menu entries breaks both unit tests and e2e locators - update
  them in the same batch and scope e2e to `.pause-modal`.

## Session handover - 2026-12-13 (scene photo button and pause menu grouping)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### Shipped this session
- Photo mode is now reachable from the terrarium header (camera button,
  `ui/PhotoButton.tsx`) as well as the pause menu.
- The pause menu's flat Options list is grouped into Your world / Progress /
  Lab / Game, and "Audio & UI Scale" became "Settings"; the e2e locators are
  scoped to `.pause-modal` because the HUD keeps its "Open Settings" button.
- Deliberately not moved into Settings yet: the deep panels (Clans,
  Settlements, Chronicle, Research, Powers, Experiments, Breeding) stay one
  click from the pause screen until the consolidation is decided.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1621 unit tests passed, 6 probes skipped, 206 files
- Coverage 96.3% statements / 97.75% lines (gate 95/88/94/96)
- 32 Playwright e2e tests
- Production build succeeds

### Task list for the next agent (in order)
1. Decide the deeper pause-menu consolidation (a tab strip, or moving the Lab
   into Settings).
2. Timeline scrubber (the big one) - design the snapshot/restore boundary
   first.
3. Mutation testing for `collectionDB` and the tab lock; `saveSystem` is at
   79.6%.

### Drift checks
- Header buttons share the `tutorial-button` style; a sixth one may crowd the
  phone HUD that e2e measures at 568x320.
- Renaming pause-menu entries breaks e2e locators - scope them to
  `.pause-modal`, never the bare page.

## Session handover - 2026-12-13 (photo mode)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### Shipped this session
- Photo mode from the pause menu (`ui/PhotoModeBar.tsx`, `isPhotoMode` in the UI
  store): HUD hidden, simulation paused, god tool disarmed; caption field plus
  Capture through the postcard pipeline; Escape/Exit restores the previous
  speed only if the world was running.
- `App` hides the terrarium overlay and the notice stack while it is open, and
  the keyboard shortcuts treat it as a modal.
- The timeline scrubber is still the big open item: it needs a world
  snapshot/restore design across every system, not a single batch.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1620 unit tests passed, 6 probes skipped, 205 files
- Coverage 96.29% statements / 97.76% lines (gate 95/88/94/96)
- 32 Playwright e2e tests
- Production build succeeds

### Task list for the next agent (in order)
1. Timeline scrubber (the big one) - design the snapshot/restore boundary
   first.
2. Mutation testing for `collectionDB` and the tab lock; `saveSystem` is at
   79.6%.
3. Pick the next item from `ROADMAP.md` Tier 2.

### Drift checks
- Photo mode is UI state only and never saved; the pause/resume lifecycle
  lives in `PhotoModeBar`'s mount effect.
- Hiding HUD JSX can turn inline store selectors into conditional hooks -
  hoist selectors to the top of `App`.

## Session handover - 2026-12-13 (reproduction mutation score)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### Shipped this session
- Survivor-driven contract tests for `reproduction.ts`: the mutation score
  went 57.6% -> **87.2%** (382 mutants: 333 killed, 49 survived). The new
  tests pin each diet's threshold/cooldown/chance, mate eligibility guards,
  exact-threshold boundaries, bond reunion radius, inherited-stat averaging,
  hue/bravery mutation bounds and spawn offset/clamping.
- Triage of the remaining 49 survivors: population-cap guards made redundant
  by inner checks, single-tick bookkeeping counters, and the shared
  `nearbyMates` buffer (overwritten every search). Equivalent or low value -
  left alone rather than chased.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1609 unit tests passed, 6 probes skipped, 204 files
- Coverage 96.29% statements / 97.75% lines (gate 95/88/94/96)
- 32 Playwright e2e tests
- Production build succeeds

### Task list for the next agent (in order)
1. Timeline scrubber (the big one), or a real photo mode.
2. Mutation testing for `collectionDB` and the tab lock; `saveSystem` is at
   79.6%.
3. Pick the next item from `ROADMAP.md` Tier 2.

### Drift checks
- `reproduction.test.ts` expects values from the shared constants
  (`HERBIVORE_REPRO_*` etc.), so tuning updates most expectations
  automatically - the exact-threshold assertions are the point and should
  stay.
- Stryker's command runner takes the test command per target; the config only
  holds the `saveSystem` default.

## Session handover - 2026-12-13 (slow motion)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### Shipped this session
- 0.25x slow motion in the time controls (pause/resume returns to it), hidden
  on short landscape phones: the HUD geometry e2e caught a 16px overlap with
  the camera controls at 568x320, and the hide rule needs
  `.media-btn.media-btn-slow` specificity to beat `.media-btn`.
- Photo mode was skipped on purpose: the pause-menu Postcard already exports
  the live canvas with a caption, so a separate mode would duplicate it.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1586 unit tests passed, 6 probes skipped, 204 files
- Coverage 96.3% statements / 97.75% lines (gate 95/88/94/96)
- 32 Playwright e2e tests
- Production build succeeds

### Task list for the next agent (in order)
1. Timeline scrubber, or a real photo mode (framing + custom caption) if the
   Postcard is not enough.
2. Mutation testing on `reproduction` (57.6%) per `QUALITY.md`.

### Drift checks
- Keep the slow-motion button hidden in the short-landscape media query; the
  bottom HUD is measured by e2e at 568x320.

## Session handover - 2026-12-13 (divine diplomacy)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### Shipped this session
- `engine/diplomacy.ts` plus the Diplomacy section of the Clans tab: the
  player spends devotion on a clan pair - Gift (+15, 10 faith), Incite (-20,
  10 fear) and Peace (15 faith, at war only, sets the uneasy-peace value and
  clears the war clock).
- Pairs list wars first, capped at 8; every action writes a PLAYER_TOOL
  journal line, and inciting across the war line also writes `warDeclared`.
- No new saved state: relations, war clocks and devotion were already
  persisted or transient as before.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1585 unit tests passed, 6 probes skipped, 204 files
- Coverage 96.27% statements / 97.74% lines (gate 95/88/94/96)
- 32 Playwright e2e tests
- Production build succeeds

### Task list for the next agent (in order)
1. Slow motion (0.25x) and photo mode, or the timeline scrubber.
2. Mutation testing on `reproduction` (57.6%) per `QUALITY.md`.
3. More diplomacy depth: player-brokered alliances, treaties, or clan
   schisms.

### Drift checks
- Diplomacy moves relations only through `adjustRelation`; war parties and
  clocks key off the relation, so never write a relation value directly.
- `brokerPeace` reuses `PEACE_VALUE` from `war.ts` - the exhausted-peace value
  stays one fact.
- The three defensive `!pair || !spendDevotion` guards in `diplomacy.ts` are
  unreachable through the `can*` checks and are left uncovered on purpose.

## Session handover - 2026-12-13 (Darwinpedia and journal search)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### Shipped this session
- Darwinpedia catalog search + sort pills (Catalog, Newest, A-Z): pure
  `features/collection/catalogFilter.ts` filters by name and returns sorted
  copies, so the store's collection order is never mutated.
- Field Journal search box: matches the formatted entry text (creature and
  clan names included) and combines with the category tabs; the empty message
  names the query when nothing matches.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1568 unit tests passed, 6 probes skipped, 202 files
- Coverage 96.28% statements / 97.72% lines (gate 95/88/94/96)
- 32 Playwright e2e tests
- Production build succeeds

### Task list for the next agent (in order)
1. Remaining UX polish: slow motion (0.25x) and photo mode, or the timeline
   scrubber (the biggest learning feature the deterministic engine supports).
2. Mutation testing on `reproduction` (57.6%) per `QUALITY.md`.
3. Pick the next item from `ROADMAP.md` Tier 2.

### Drift checks
- Journal search matches `formatJournalEntry` output, so a new template is
  searchable automatically - keep search and display reading the same text.
- `catalogFilter.ts` returns copies; never sort `useCollectionStore.metadata`
  in place.

## Session handover - 2026-12-13 (onboarding walkthrough)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### Shipped this session
- `docs/walkthrough.md`: the guided onboarding tour - how one frame flows,
  the code map, the rules to respect, the batch workflow, a reading order and
  the drift checks that must change together. Mapped in `README.md` as
  the first stop for a fresh session.

### Verification (last full run)
- Docs only: `npm run docs:check` passes (22 files). No source changed, so the
  unit/e2e gate was not re-run.

### Task list for the next agent (in order)
1. Pick the next item from `ROADMAP.md` or the previous session's list below.

### Drift checks
- A new document under `docs/` must be added to the map in `docs/README.md`, or
  `docs:check` fails.

## Session handover - 2026-12-13 (the Powers tree)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### Shipped this session
- `engine/powers.ts`: four devotion powers in two branches with tier
  prerequisites - Faith: Kind Hands (Blessing +50% heal), Deep Roots (shrines
  +1 faith); Fear: War Drums (siege +25%), Long Night (Dread +3s panic).
- Persisted as `world.powers` (`SAVE_VERSION` 13) with a Powers tab in the
  pause menu (pools, owned/locked states, buy buttons).

### Verification (last full run)
- Lint and strict TypeScript clean
- 1475 unit tests passed, 6 probes skipped, 185 files
- Coverage 96.6% statements / 97.95% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. More powers / deeper branches, or
2. Tier 2 items (predict-then-observe experiments, lesson mode, achievements
   album, accessibility pass).

### Drift checks
- Power ids are plain strings in the save; `POWER_NODES` is the source of
  truth and unknown ids in `world.powers` are simply ignored by `hasPower`.
- Each power's effect lives at its consumer (settlements, war, useGodTools):
  when adding one, wire the effect and a test in the same place.

## Session handover - 2026-12-13 (professions act)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### Shipped this session
- `engine/roles.ts` (`updateRoles`, after work and war): an idle, fed healer
  seeks and mends the most wounded clanmate (HEAL_LOW 60%, 1.5 HP/s, earns
  Healer XP); farmers and shamans steer back to their building.
- War parties sort by `damage * siegeMultiplier`, so guards lead.
- Deterministic: no RNG, array-order patient selection.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1461 unit tests passed, 6 probes skipped, 183 files
- Coverage 96.66% statements / 97.93% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. Role assignment UI, or more role behaviours (guard patrols, farmers planting
   at the farm), or
2. Faith/Fear power tree, or a Tier 2 item.

### Drift checks
- `updateRoles` runs last and only steers WANDERING, fed creatures without a
  work or war order; keep that gate or roles will override survival.
- Healing is capped by HEAL_LOW: it must not become a fountain of youth.

## Session handover - 2026-12-13 (tending roles)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### Shipped this session
- Farmer, Healer and Shaman XP from tending a farm, granary or shrine
  (`tendersNear`, up to 3 members per building).
- Their levels improve the building: farm interval / (1 + 0.15 per Farmer
  level), granary meal +5 per Healer level, shrine faith +1 per 2 Shaman levels
  and heal +2 per level.
- The full roadmap skill list (7) is now wired and import-validated.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1455 unit tests passed, 6 probes skipped, 182 files
- Coverage 96.69% statements / 97.92% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. Role assignment UI (pick a profession per creature) or profession-driven
   behaviour (a healer that actually seeks the wounded), or
2. Faith/Fear power tree, or a Tier 2 item.

### Drift checks
- Skill ids live in `types/index.ts`, `SKILL_IDS` in `entityValidation.ts` and
  `WORK_SKILLS` in `skills.ts` - all three must change together.
- Tenders are the first `MAX_TENDERS` members within a building's radius in
  array order: deterministic, but it favours earlier members. Sort deliberately
  if that ever matters.

## Session handover - 2026-12-13 (skilled labour and guards)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### Shipped this session
- Worker selection sorts by the skill the site needs (BUILDER when supplied,
  MINER/FORAGER while gathering), hunger breaking ties.
- GUARD skill from sieging; +15% siege damage per level, validated on import.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1452 unit tests passed, 6 probes skipped, 182 files
- Coverage 96.68% statements / 97.91% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. Remaining roadmap skills need real creature behaviours (farmer, healer,
   shaman), or a role-assignment UI, or
2. Faith/Fear power tree, or a Tier 2 item.

### Drift checks
- `WorkSkill` now equals `SkillId`; `SKILL_IDS` in entityValidation and the
  `SkillId` union must stay in sync with `WORK_SKILLS`.
- Worker sorting must stay stable: skill first, then hunger.

## Session handover - 2026-12-13 (skills from work)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### Shipped this session
- `engine/skills.ts`: Builder, Miner and Forager XP from real work, levels
  derived from XP (10 per level, max 5), persisted per creature
  (`SAVE_VERSION` 12, validated on import).
- Effects: build speed +10% per Builder level; +1 unit of yield per two
  Miner/Forager levels.
- The inspector shows the strongest earned role.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1449 unit tests passed, 6 probes skipped, 182 files
- Coverage 96.68% statements / 97.93% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. More skills from the roadmap (farmer, guard, healer, shaman) and role
   assignment, or
2. Faith/Fear power tree, or a Tier 2 item.

### Drift checks
- Skill ids are validated in `entityValidation.ts` (`SKILL_IDS`) and listed in
  `types/index.ts`; add a new skill in both places plus `skills.ts`.
- Levels are always derived (`skillLevel`), never stored.


## Archive

Older session snapshots live in `handover-archive.md` so this file stays readable.

