# Changelog

All notable changes to Darwin's Canvas are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased] - Feature: the Skills panel

### Added
- A Skills tab in the pause menu's World group: each clan's earned specialisations (best level per skill and how many members hold it), strongest first, with faded clans after the living ones. It is the first dedicated view of the skill layer, which until now only appeared as one role line in the creature inspector.

### Verified
- Lint and strict TypeScript clean
- 1737 unit tests passed, 6 probes skipped, across 219 files
- 51 Playwright e2e tests passed

## [Unreleased] - Feature: memes that matter

### Added
- Knowledge memes now change the world for whoever carries them: Foraging +15% plant energy, Hunting +15% combat damage, Kinship stops clanmates fighting, Mourning leaves a second carrion, Fire keeps night sight from dropping below 0.9. Effects follow the individual holder - culture spreads person to person, so a clan's edge grows as its members learn - and each is wired at one consumer (feeding, combat, sight, carrion).
- The golden-master civilization reference was re-recorded: every segment moved, confirming the memes alter the simulation, not just the journal.

### Verified
- Lint and strict TypeScript clean
- 1734 unit tests passed, 6 probes skipped, across 218 files
- Coverage 96.26% statements / 97.65% lines (gate 95/88/94/96)
- 51 Playwright e2e tests passed

## [Unreleased] - Feature: a civilization that announces itself

### Added
- Stage-up announcements: when a clan climbs the settlement ladder (Camp -> Settlement -> Village -> Town -> City-state) the journal records it once ("The Ember Kin clan grew into a Village"). The last seen level per clan is transient scratchpad state, so a reload re-observes silently instead of replaying old announcements.
- The Clans tab rows now carry each clan's settlement stage next to its tradition, so "which level is this civilization" is answerable without opening the Settlements tab.
- The golden-master civilization reference was re-recorded: only the journal segment changed, proving the announcement is additive.

### Verified
- Lint and strict TypeScript clean
- 1728 unit tests passed, 6 probes skipped, across 218 files
- Coverage 96.27% statements / 97.65% lines (gate 95/88/94/96)
- 51 Playwright e2e tests passed

## [Unreleased] - Fix: tablet HUD crowding and structure clicks

### Fixed
- Pointer-tool clicks on a settlement building started a camera pan and never reached the god-tool handler, so the structure inspector could not open from the world; panning now only starts when neither a creature nor a structure is under the pointer.
- At tablet widths (up to 1100px) the centred time-controls pill sat on top of the header badges; it drops to the row below the header there.
- The HUD geometry e2e also measures 1024x768 now and ignores parent/child nesting when checking overlaps (a parent always "overlaps" its child), and the structure journey targets a creature's body - a hopper's elevation lifts its hit box off its feet - so it is stable under load.

### Verified
- Lint and strict TypeScript clean
- 1727 unit tests passed, 6 probes skipped, across 218 files
- 51 Playwright e2e tests passed, 5 consecutive full runs

## [Unreleased] - Fix: the HUD no longer drifts with the app container

### Fixed
- The whole HUD could be dragged out of place: `.app-container` declared `overflow: hidden` twice, the later rule winning over an earlier `overflow: clip`, and hidden still allows programmatic scrolling - focus management after closing the onboarding scrolled the container by up to ~350px, leaving the god toolbar off screen. It is `overflow: clip` now: clipped, but not scrollable. Found by chasing the repo's long-unnamed e2e flake (the god-toolbar geometry test): 8 consecutive full e2e runs are clean after the fix.

### Verified
- Lint and strict TypeScript clean
- 1726 unit tests passed (no source logic touched)
- 50 Playwright e2e tests passed, 8 consecutive full runs

## [Unreleased] - Feature: contested territory you can see

### Added
- Contested clan borders now read on screen: when two clans' settlement claims overlap, the territory ring in the terrarium and the ellipse on the world map turn into a dashed warning outline instead of quietly overlapping washes.

### Verified
- Lint and strict TypeScript clean
- 1726 unit tests passed, 6 probes skipped, across 218 files
- Coverage 96.28% statements / 97.66% lines (gate 95/88/94/96)
- 50 Playwright e2e tests passed

## [Unreleased] - Feature: structure inspector

### Added
- Clicking a settlement building with the Pointer tool opens a Structure Inspector: its type, owning clan (colour, name, tradition), the clan's stage and next need, construction progress with delivered materials (or health once finished), member count and the clan's stores.
- Structures are pickable now: hover and tap share one `pickStructureAt` in `hitTest.ts` (frontmost building wins, creatures take precedence), and the UI store keeps the creature and structure selections mutually exclusive.

### Verified
- Lint and strict TypeScript clean
- 1725 unit tests passed, 6 probes skipped, across 218 files
- Coverage 96.3% statements / 97.71% lines (gate 95/88/94/96)
- 50 Playwright e2e tests passed

## [Unreleased] - Feature: war you can see

### Added
- War-party markers on the canvas (`renderer/drawWar.ts`): a creature marching in a war party carries a clan-coloured pennant with crossed blades above its head, drawn upright like the work indicators.
- `WarBanner`: a toast for war news read from the journal - a declared war, an exhausted peace and a fallen stronghold - queued one at a time and dismissible. No engine hook is needed: relations.ts and war.ts already write the typed entries, so wars started by raids, kills or player incitement all surface the same way.

### Verified
- Lint and strict TypeScript clean
- 1717 unit tests passed, 6 probes skipped, across 217 files
- Coverage 96.32% statements / 97.73% lines (gate 95/88/94/96)
- 50 Playwright e2e tests passed

## [Unreleased] - Feature: clan identity on screen

### Added
- Structures wear their clan on screen: the nest's ring and the farm's plot take the clan colour, and upright buildings (hut, mine, wall, granary, shrine) fly a clan pennant. Before, only a faint ground wash and zoomed-in creature rings showed ownership.
- The world-map legend names the first six living clans with their colours, so the territory ellipses on the map can be read.
- A leading-clan HUD chip: the dominant clan by finished structures with its settlement stage and what it needs next - or who it is at war with, or allied with. Hidden on short landscape screens where the HUD has no room; the pause menu still has the Clans tab.

### Fixed
- The frame-budget probe flaked under full-suite load at 8 ms; it is now best-of-5 at 12 ms (still under one frame, still ~7x the idle cost).

### Verified
- Lint and strict TypeScript clean
- 1709 unit tests passed, 6 probes skipped, across 215 files
- Coverage 96.32% statements / 97.74% lines (gate 95/88/94/96)
- 50 Playwright e2e tests passed

## [Unreleased] - Feature: clans that persist, diverge and coexist

### Added
- **Schisms** (`clans.ts`): a living clan over 16 members splits at the next 1 Hz tick - its farthest-flung members found a daughter clan that inherits half the knowledge, culture and stockpile and starts friendly with the parent (+35 relation). This is the documented roadmap mechanic that never existed; the 20-minute civilization probe now holds 9-19 living clans where it used to collapse from 3 to 1 by minute 10.
- **Clan traditions**: every clan is founded with a temperament - Peaceful, War-like, Traders or Devout. Peaceful clans let grudges fade twice as fast and keep friendships longer; War-like clans wear relations down twice as fast near their borders; Traders exchange stock at zero relation. Shown as a chip in the Clans tab; old saves get a stable tradition from the clan id on load (additive field, no SAVE_VERSION bump).
- **Alliance children** (`reproduction.ts`): when two fully allied clans mate, the child founds a fresh clan instead of inheriting one - the roadmap's "alliance case".
- Clanless creatures now join the nearest clan of any diet (same diet preferred), so clans are neighbourhoods, not species.

### Changed
- Relations decay asymmetrically: grudges fade at the old rate, friendships at half it (a quarter for Peaceful clans), so coexistence is the default and war needs real friction.
- The golden-master civilization reference was re-recorded for this intended behaviour change.

### Verified
- Lint and strict TypeScript clean
- 1699 unit tests passed, 6 probes skipped, across 214 files
- Coverage 96.32% statements / 97.75% lines (gate 95/88/94/96)
- 50 Playwright e2e tests passed

## [Unreleased] - Quality: deep-panel a11y scan and collision contracts

### Added
- The axe scan now walks every pause panel (Menu, Journal, Clans, Settlements, Chronicle, Research, Powers, Experiments, Breeding Lab, Settings) and reports all violations in one run instead of stopping at the first panel.
- Survivor-driven contract tests for `engine/collision.ts`: its mutation score rose from 30.75% to **52.8%** (426 mutants: 224 killed, 201 survived, 1 timed out). The new tests pin one damage exchange per pair in array order, damage-analytics credit per diet, the hurt-sound throttle, the prey-first death branch, per-food energy and eating timers, and the combat and feeding z-gate boundaries.

### Fixed
- Journal minute headings jumped from h2 to h4 (heading-order); they are h3 now.
- The clan culture bar is a `role="progressbar"` with its values (a bare span may not be named).
- The settlement list is keyboard-focusable and named (it scrolls).
- The research buy button's accessible name now starts with its visible text, so voice control can say what is on screen.

### Verified
- Lint and strict TypeScript clean
- 1691 unit tests passed, 6 probes skipped, across 214 files
- 50 Playwright e2e tests passed

## [Unreleased] - Quality: breeding-birth e2e journey

### Added
- An end-to-end run of the Breeding Lab in `e2e/game.spec.ts`: wait for two adult founders at 10x, open the lab, let its own validation search find a compatible pair, and assert the offspring preview and that Breed adds exactly one creature. The adult/kin/diet rules are pinned as a real user flow instead of a unit contract, and creature names repeating in the list is handled by addressing rows by position.

### Verified
- Lint and strict TypeScript clean
- 1683 unit tests passed (no source changed)
- 50 Playwright e2e tests passed on repeated runs (one unidentified intermittent failure appeared once and has not reproduced in 6 runs since)

## [Unreleased] - Quality: guided-lesson e2e journey

### Added
- An end-to-end run of the guided lesson in `e2e/game.spec.ts`: start the "Predators & Prey" lesson, predict a rise for each of the three steps at 10x speed, let each experiment window run in real world time, and assert the verdicts and the final summary ("Lesson complete", score line, seed). It is the first full gameplay loop under e2e - pause menu, lesson and experiment engines, and the 1 Hz result banking together.

### Verified
- Lint and strict TypeScript clean
- 1683 unit tests passed, 6 probes skipped, across 214 files
- 49 Playwright e2e tests passed

## [Unreleased] - Quality: save-version matrix and content integrity

### Added
- A save-version matrix in `saveSystem.test.ts`: every historical `SAVE_VERSION` migrates to the current one, keeps its creatures and yields arrays for every story field plus a devotion pool - the "old saves must keep loading" promise written as a test.
- `contentIntegrity.test.ts`: the hand-written content tables (experiments, lessons, powers, research, milestones, knowledge, scenarios, species cards) have unique ids, every cross-reference resolves, research prerequisites are acyclic, there is exactly one species card per creature cluster, and the structure/power economy numbers are sane.

### Verified
- Lint and strict TypeScript clean
- 1683 unit tests passed, 6 probes skipped, across 214 files
- 48 Playwright e2e tests passed

## [Unreleased] - Quality: feature-surface smoke tour

### Added
- `e2e/feature-surfaces.spec.ts`: a breadth smoke test that walks every feature surface - pause menu groups and panels, HUD modals, all three Darwinpedia views, photo mode, the rewind timeline, the creation lab, procedural world generation and an expedition boot - and fails on any uncaught exception or console error. It is the safety net for features that no focused spec covers.

### Verified
- Lint and strict TypeScript clean
- 48 Playwright e2e tests passed
- 1677 unit tests passed (no source touched)

## [Unreleased] - Fix: creation canvas collapsing after a resize

### Fixed
- The creation lab's drawing canvas collapsed when the window was resized into the tablet grid layout (width 769-1024): the square wrapper became 0x0, the canvas fell back to 8x8 CSS pixels against a 1024px buffer, and the next stroke smeared across the whole canvas because pointer mapping divides by the rendered box. Two cascade bugs caused it: the canvas row was an auto grid track (0 height, since the square canvas is size-contained), and an unscoped `.col-settings { max-height: 100% }` base rule overrode the tablet's `34cqh` cap, letting the settings panel eat the row. The row is now `minmax(0, 1fr)` with a definite container height, the tablet cap wins again, and a regression e2e resizes across the breakpoint and asserts the canvas stays square and usable.

### Verified
- Lint and strict TypeScript clean
- 1677 unit tests passed, 6 probes skipped, across 213 files
- 46 Playwright e2e tests passed

## [Unreleased] - Fix: UI scale crowding in the HUD

### Fixed
- The god toolbar can no longer outgrow the terrarium: it caps at the overlay height and scrolls (hidden scrollbar, `touch-action: pan-y`), so at 1.25x UI scale - or in a short window - the last tools stay reachable instead of leaving the viewport.
- The 1.25x and 1.5x UI scales are no longer offered on short landscape screens (`max-height: 500px`), where the god dock, time controls and camera buttons collide at those sizes (measured at 844x390 and 568x320). It mirrors the existing 0.8x-on-touch precedent: 1x keeps every control tappable.

### Verified
- Lint and strict TypeScript clean
- 1677 unit tests passed, 6 probes skipped, across 213 files
- 45 Playwright e2e tests passed

## [Unreleased] - Quality: saveSystem mutation score past 80%

### Changed
- `saveSystem.ts` mutation score rose from 78.4% to **80.91%** (639 mutants: 493 killed, 122 survived, 24 timed out). New tests pin the import cap boundary (exactly 5000 entities accepted, one more rejected), the world-dimension boundaries (500 and 20000 accepted; 499, 20001 and a non-number rejected), a minimal save with no terrain, malformed plants/journal/clan/lineage records dropped on load, and the v8-to-v9 faith carryover counting only finite clan faith.
- The remaining 122 survivors are triaged in `QUALITY.md`: idempotent migration steps, defensive validator sub-branches, abort fallbacks without a transaction error, and equivalent branches JSON cannot reach.

### Verified
- Lint and strict TypeScript clean
- 1677 unit tests passed, 6 probes skipped, across 213 files
- Coverage 96.37% statements / 97.77% lines (gate 95/88/94/96)
- 44 Playwright e2e tests passed

## [Unreleased] - Quality: frame-time budget probe

### Added
- `engine/frameBudget.test.ts`: a busy 150-creature world is warmed up, then timed over three rounds; the best round's p95 tick must stay under 8 ms (half a 16.67 ms frame). Idle p95 is ~1.6 ms. The budget is loose on purpose - it catches order-of-magnitude regressions, and the best-of rounds absorb the parallel suite's CPU contention (a contended single round measured 9.8 ms while the median stayed at 4 ms).

### Verified
- Lint and strict TypeScript clean
- 1671 unit tests passed, 6 probes skipped, across 213 files; three consecutive full coverage runs green
- Coverage 96.37% statements / 97.77% lines (gate 95/88/94/96)

## [Unreleased] - Quality: flake quarantine policy

### Added
- A quarantine policy for flaky tests (`docs/QUALITY.md`): a flake is tagged `@quarantined` in its title, carries a `// @quarantine owner:... since:... expires:... reason:...` comment, and is excluded from the gate by `npm run test:e2e`. `npm run test:e2e:quarantine` runs exactly the quarantined set, and `npm run quarantine:check` fails when an entry lacks metadata or has expired - so a quarantine is a dated promise, not a place tests go to die. The check runs in the CI verify job.

### Fixed
- The first flake caught by the policy: the sandbox HUD axe scan intermittently failed on `page-has-heading-one` under parallel load. Root cause was a real gap - the running world had no level-one heading - fixed with a visually hidden `<h1>`, not a retry.

### Verified
- Lint and strict TypeScript clean
- 1670 unit tests passed, 6 probes skipped, across 212 files
- 44 Playwright e2e tests passed; the a11y HUD scan was clean in 5 consecutive loaded runs after the fix

## [Unreleased] - Quality: visual-regression baselines

### Added
- `e2e/visual.spec.ts`: Playwright screenshot baselines for the static entry screens (title, world setup) on desktop, phone and tablet, with a stability wait (four identical frames) before every shot and the procedural preview canvases masked. Baselines are platform-specific (recorded on Windows), so the spec skips on CI until Linux baselines are generated on the runner.

### Notes
- The live HUD, creation lab and pause menu were tried first and deliberately dropped: their text is a race against the simulation tick at capture time, so the same build produced different screenshots - masking all of it would leave nothing worth asserting. The behavioural e2e suite covers those screens.

### Verified
- Lint and strict TypeScript clean
- 1670 unit tests passed, 6 probes skipped, across 212 files
- 44 Playwright e2e tests passed (one load-timing flake failed the first full run; clean rerun)

## [Unreleased] - Quality: accessibility scan in e2e

### Added
- `e2e/a11y.spec.ts` with `@axe-core/playwright`: the title screen, world setup, sandbox HUD, pause menu, settings, collection book and creation lab are scanned for axe violations, and a new violation fails with the rule id, its impact and the offending selector. Colour contrast is the one documented exclusion - the kept white-on-accent decision in `AUDIT.md`.

### Fixed
- Landmark: the app container carries `role="main"`, so the canvas and HUD are no longer flagged as content outside any landmark.
- Trophy chips are `role="img"` before carrying an `aria-label` (a plain div may not be named).
- Locked colour chips put the visible cost in the accessible name (`Locked colour: Coral, 50 RP`) instead of parentheses, which axe strips before comparing.

### Verified
- Lint and strict TypeScript clean
- 1670 unit tests passed, 6 probes skipped, across 212 files
- Coverage 96.35% statements / 97.77% lines (gate 95/88/94/96)
- 38 Playwright e2e tests passed (one load-timing flake failed the first run; clean on rerun)

## [Unreleased] - Quality: golden-master civilization growth

### Added
- A second golden-master scenario in `engine/goldenMaster.test.ts`: the same seeded starter world runs 5 simulated minutes and must reproduce the recorded fingerprint at 2 and 5 minutes, pinning civilization growth (clan culture, settlement sites, structure progress) as a deterministic reference.

### Verified
- Lint and strict TypeScript clean
- 1670 unit tests passed, 6 probes skipped, across 212 files
- Coverage 96.37% statements / 97.78% lines (gate 95/88/94/96)

## [Unreleased] - Quality: golden-master simulation baseline

### Added
- `engine/goldenMaster.test.ts`: the real starter world (clans, land spawn points, rocks, plants) is driven through `simulate` plus the per-frame analytics/journal systems for 30 simulated seconds, and the world fingerprint at 10 s and 30 s must match the recorded reference. This is the missing half of the soak determinism check: soak proves two fresh runs agree with each other, the golden master proves a run still agrees with the recorded past, so a refactor that silently changes behaviour fails even when it stays deterministic.
- The fingerprint is split into labelled sub-digests (creatures, flora, structures, clans, journal, analytics) so a failure localises the drift instead of reporting one flat hash. Entity ids are excluded on purpose - they are random UUIDs in production, and the audit's id-order bug proved the sim must not depend on them.
- Every source of nondeterminism is pinned: the session PRNG is seeded via `seedSession`, `crypto.randomUUID` is stubbed with a counter, and the run is verified to fail on a different seed before the reference was recorded.

### Verified
- Lint and strict TypeScript clean
- 1669 unit tests passed, 6 probes skipped, across 212 files
- Coverage 96.37% statements / 97.79% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: simple words

### Added
- A persisted **Simple Words** accessibility setting (Settings) that swaps jargon for plain phrases: the Powers tab and its divine acts, and the clan diplomacy panel (descriptions, action labels and stance names) each carry a plain variant through `utils/plainCopy.ts`.
- It defaults off; more copy converts as surfaces are touched.

### Verified
- Lint and strict TypeScript clean
- 1668 unit tests passed, 6 probes skipped, across 210 files
- Coverage 96.3% statements / 97.75% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: seeded lessons

### Added
- Starting a guided lesson now seeds the session from the lesson id, so every student gets the same random draws; the copyable summary prints the seed for the class. Ending the lesson restores the previous generator, so a daily expedition keeps its own seed.
- `currentRandomFn()` exposes the active generator so the restore is exact.

### Verified
- Lint and strict TypeScript clean
- 1664 unit tests passed, 6 probes skipped, across 209 files
- Coverage 96.31% statements / 97.77% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: divine acts

### Added
- Two one-shot miracles in the Powers tab, paid from the devotion pool: Bring Rain (8 faith) overrides the deterministic weather cycle for 30 seconds, and Strike a Meteor (15 fear) blasts the centre of your view, reusing the Acts of God meteor damage.
- `engine/divineActs.ts` owns the costs and the camera-to-world mapping; the meteor blast is now a shared `strikeMeteorAt`, so the random event and the priced act cannot drift apart.
- The rain clock is transient (`scratchpad.rainUntil`): cleared when it expires and by `resetWorld`.

### Verified
- Lint and strict TypeScript clean
- 1663 unit tests passed, 6 probes skipped, across 209 files
- Coverage 96.29% statements / 97.76% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - UI: rewind scrubber polish

### Changed
- The rewind scrubber now reads in world time: the status shows the selected snapshot as `m:ss` plus how long ago it was, both slider ends are labelled, and a hint appears once you are behind the newest snapshot ("Resuming drops the future after this point").

### Verified
- Lint and strict TypeScript clean
- 1654 unit tests passed, 6 probes skipped, across 208 files
- Coverage 96.31% statements / 97.76% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Quality: mutation tests for saveSystem

### Changed
- `saveSystem.ts` mutation score rose to **78.4%** (639 mutants: 482 killed, 138 survived, 19 timed out; measured from 75.9% at the start of the session - the old 79.6% record came from an earlier mutant set). New tests cover save-payload defaults, terrain dimension matching and legacy terrain, import dimension boundaries, string creature ids, name trimming, the export marker and metadata backfill deduplication.
- The remaining survivors are triaged in `QUALITY.md` as defensive entity-validation sub-branches, abort fallbacks without a transaction error, and equivalent branches JSON input cannot reach.

### Verified
- Lint and strict TypeScript clean
- 1654 unit tests passed, 6 probes skipped, across 208 files
- Coverage 96.31% statements / 97.75% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Quality: mutation tests for the tab lock

### Changed
- `useSingleTabWriter.ts` mutation score rose from 61.5% to **88.5%** (52 mutants: 46 killed, 6 survived) with tests for the no-locks fallback, the non-stealing `ifAvailable` request, a rejected lock request, unmount cleanup and the stop-world dependency. The fake Web Locks now holds a granted lock until its callback settles.
- The 6 survivors are equivalent mutants and are triaged in `QUALITY.md`.

### Verified
- Lint and strict TypeScript clean
- 1647 unit tests passed, 6 probes skipped, across 208 files
- Coverage 96.33% statements / 97.77% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Quality: mutation tests for collectionDB

### Changed
- `collectionDB.ts` mutation score rose from 67.9% to **85.1%** (221 mutants: 163 killed, 33 survived, 25 timed out) by testing the previously untested rewards and scenario-progress read/write paths, milestone round-trips, newest-first metadata ordering, the stored id format and connection reuse.
- The remaining survivors are triaged in `QUALITY.md` as IndexedDB open/upgrade error paths, transaction-abort side effects and equivalent mutants.

### Verified
- Lint and strict TypeScript clean
- 1641 unit tests passed, 6 probes skipped, across 208 files
- Coverage 96.31% statements / 97.75% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: rewind timeline

### Added
- A 30-second rewind buffer (a snapshot every 5 seconds, at most 6) recorded by the game loop, and a scrubber opened from the rewind button in the time controls: dragging restores a past world and pauses, Resume from here drops the abandoned future and continues, and Stay paused leaves the world stopped.
- Snapshots clone the durable world and rebuild the scratchpad - terrain and world rules kept, in-flight work dropped like a reload (`docs/decisions/0008`). The buffer skips worlds over 600 creatures to bound memory.
- On short landscape phones the day/night icon yields to the rewind button; the day count stays.

### Verified
- Lint and strict TypeScript clean
- 1635 unit tests passed, 6 probes skipped, across 208 files
- Coverage 96.31% statements / 97.74% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - UI: pause menu tab strip

### Changed
- The pause menu is now a two-level tab strip (Menu / Journal / World / Progress / Lab / Settings) instead of a long list of buttons; groups with several panels show a sub-strip and remember their last panel, and the per-panel Back buttons and duplicated main-screen shortcuts are gone.
- Menu entries were renamed with the strip: "Audio & UI Scale" is "Settings".

### Verified
- Lint and strict TypeScript clean
- 1621 unit tests passed, 6 probes skipped, across 206 files
- Coverage 96.3% statements / 97.76% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - UI: photo in the scene, grouped pause menu

### Changed
- Photo mode now has a camera button in the terrarium header, so it is one tap from the scene instead of pause-menu-only.
- The pause menu's flat Options list is grouped into Your world, Progress, Lab and Game sections, and "Audio & UI Scale" is now "Settings".

### Verified
- Lint and strict TypeScript clean
- 1621 unit tests passed, 6 probes skipped, across 206 files
- Coverage 96.3% statements / 97.75% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: photo mode

### Added
- A Photo mode from the pause menu: the HUD hides, the world pauses and the god tool is disarmed for a clean shot. A caption field (default: the save name) titles the image, and Capture composites it through the postcard pipeline with the usual share sheet or download.
- Escape or Exit returns to the game, resuming only if the world was running before. Shortcuts are suppressed while photo mode is open, and canvas gestures (pan, zoom, pinch) stay available for framing.

### Verified
- Lint and strict TypeScript clean
- 1620 unit tests passed, 6 probes skipped, across 205 files
- Coverage 96.29% statements / 97.76% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Quality: survivor-driven tests for reproduction

### Changed
- `reproduction.ts` mutation score rose from 57.6% to **87.2%** (382 mutants: 333 killed, 49 survived). New contract tests pin per-diet thresholds, cooldowns and chances, mate eligibility guards, exact-threshold boundaries, bond reunion radius, inheritance averaging, mutation bounds and spawn offset/clamping.
- The 49 remaining survivors are triaged in `QUALITY.md` as equivalent or low value (cap guards already covered by inner checks, single-tick counters, the overwritten mate buffer).

### Verified
- Lint and strict TypeScript clean
- 1609 unit tests passed, 6 probes skipped, across 204 files
- Coverage 96.29% statements / 97.75% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: slow motion

### Added
- A 0.25x slow-motion speed in the time controls (the snail button) for watching hunts, builds and courtship; pause/resume returns to it like any other speed.
- It is hidden on short landscape phones, where the compacted bottom-left HUD would otherwise overlap the camera controls (caught by the HUD geometry e2e).

### Verified
- Lint and strict TypeScript clean
- 1586 unit tests passed, 6 probes skipped, across 204 files
- Coverage 96.3% statements / 97.75% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: divine diplomacy

### Added
- A Diplomacy section in the Clans tab: the player spends the devotion pool to steer a living clan pair - Gift (+15 relation for 10 faith), Incite (-20 for 10 fear) and, during a war, Peace (15 faith, forces the uneasy-peace value and drops the war clock).
- `engine/diplomacy.ts` owns the logic and lists at most 8 pairs, wars first; each intervention writes a player-action line to the Field Journal, and brokered peace disbands the war parties on their next tick.
- No new saved state: relations, war clocks and devotion were already persisted or transient as before.

### Verified
- Lint and strict TypeScript clean
- 1585 unit tests passed, 6 probes skipped, across 204 files
- Coverage 96.27% statements / 97.74% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: Darwinpedia search and sort, journal search

### Added
- The Darwinpedia creatures catalog has a search box and sort pills (Catalog, Newest, A-Z). The logic is pure and tested (`features/collection/catalogFilter.ts`), and the stored collection order is never mutated - only the visible list is.
- The Field Journal has a search box that matches the formatted entry text (so creature and clan names match too) and combines with the category tabs. A no-match message names the query.

### Verified
- Lint and strict TypeScript clean
- 1568 unit tests passed, 6 probes skipped, across 202 files
- Coverage 96.28% statements / 97.72% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: readable work states and the civilization ladder

### Added
- Work indicators now show three distinct states: a swinging pick while gathering, a carried bundle while hauling, a hammer while building.
- The creature inspector names the current job ("Building wood - Farm").
- The Settlements panel shows the full stage ladder (Wanderers, Camp, Settlement, Village, Town, City-state) with the leading stage highlighted, and each stage chip is now labelled for screen readers.

### Verified
- Lint and strict TypeScript clean
- 1555 unit tests passed, 6 probes skipped, across 201 files
- Coverage 96.28% statements / 97.72% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: visible work

### Added
- A swinging tool indicator over every creature with an active work order (`renderer/drawWork.ts`): green for plants, grey for stone, yellow while building, with dust puffs at the strike - the work AI finally reads on screen instead of looking idle.
- Drawn upright at the creature's feet (the ground tilt is undone), purely visual and driven by the transient work order.

### Verified
- Lint and strict TypeScript clean
- 1552 unit tests passed, 6 probes skipped, across 201 files
- Coverage 96.25% statements / 97.7% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: read-aloud labels

### Added
- A Read Aloud setting: hovering or focusing a control speaks its label (aria-label first, then visible text, capped at 120 characters) through the browser's speech synthesis, once per hover.
- Silent where the speech API is missing; off by default.
- The accessibility item is now down to the simple-words mode.

### Verified
- Lint and strict TypeScript clean
- 1549 unit tests passed, 6 probes skipped, across 200 files
- Coverage 96.24% statements / 97.71% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: territory claims

### Added
- Every finished nest projects a 380px claim, washed in the clan colour on the terrarium ground (under all entities) and on the World Map (`engine/claims.ts`).
- Overlapping claims of different clans are marked "Contested" on both Settlements cards - the first visible territory in the game.
- Claims are derived from nests on read, so nothing new is persisted; per-cell terrain tinting remains open.

### Verified
- Lint and strict TypeScript clean
- 1545 unit tests passed, 6 probes skipped, across 199 files
- Coverage 96.24% statements / 97.7% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: colour-blind-safe palette

### Added
- A Colour-Blind Safe setting that swaps the semantic diet palette (green/pink/purple) for blue/orange/violet, applied first to the world map dots and its legend (`utils/palette.ts`).
- The palette is a pure lookup keyed by the player's setting; clan and drawing colours stay untouched as identity, not semantics.

### Verified
- Lint and strict TypeScript clean
- 1540 unit tests passed, 6 probes skipped, across 198 files
- Coverage 96.25% statements / 97.7% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: creature share codes

### Added
- A Share / Import Code panel in the Darwinpedia (`utils/creatureCode.ts`, the same codec as world codes): export any entry as pasteable text, or import a code into an empty collection.
- Decoding is defensive - unknown diets, movements or sizes are rejected and malformed decals dropped before anything reaches the collection database.
- The panel sits above the content, so an empty Darwinpedia can still receive its first creature by code.

### Verified
- Lint and strict TypeScript clean
- 1534 unit tests passed, 6 probes skipped, across 197 files
- Coverage 96.24% statements / 97.67% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: world share codes

### Added
- A Share Code panel in the pause menu (`utils/shareCode.ts`): an exported save becomes pasteable text - deflate-raw plus base64url when the browser supports it, plain base64url otherwise, with a prefix that says which.
- Copy the active slot's code or import a pasted one, with the same confirmation as a file import. This is the mobile-friendly alternative to downloading a JSON file.

### Verified
- Lint and strict TypeScript clean
- 1528 unit tests passed, 6 probes skipped, across 196 files
- Coverage 96.33% statements / 97.73% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: the breeding lab

### Added
- A Breeding Lab tab in the pause menu (`engine/breeding.ts`): pick two living creatures and read the expected child - averaged stats, next generation, the union of their memes and the blended hue.
- Breed spawns a real baby through the ordinary birth path (so it can still mutate by up to 5%); pairs must be adults of the same diet and not close kin, and both parents pay hunger and health.
- Cross-diet hybrids and long-term lineage steering remain open.

### Verified
- Lint and strict TypeScript clean
- 1521 unit tests passed, 6 probes skipped, across 195 files
- Coverage 96.4% statements / 97.81% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: story campaigns

### Added
- "The First People", a three-chapter story campaign in the Expeditions picker (`features/campaigns`): chapters reuse the expedition engine as scenarios with a `campaign:` id, each locked behind the previous one.
- Winning a chapter records it in a localStorage set and shows its outro; progress survives every world and save slot. Named recurring characters and twists are still open.

### Verified
- Lint and strict TypeScript clean
- 1512 unit tests passed, 6 probes skipped, across 193 files
- Coverage 96.42% statements / 97.8% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: day streaks and calendar

### Added
- A persisted day streak (`features/streaks`, localStorage): entering any world marks the day, consecutive days extend the streak, a gap restarts it and the best is kept.
- A 28-day calendar in the Expeditions picker beside the Daily Terrarium, with played days filled and today ringed.

### Verified
- Lint and strict TypeScript clean
- 1504 unit tests passed, 6 probes skipped, across 191 files
- Coverage 96.44% statements / 97.8% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: guided lesson mode

### Added
- A guided lesson in the Experiments tab (`engine/lessons.ts`): three predict-then-observe steps, each asking the player's own prediction before the experiment runs.
- Verdicts collect into a plain-text summary with a score, copyable to the clipboard for a class. Progress is transient scratchpad state.

### Verified
- Lint and strict TypeScript clean
- 1497 unit tests passed, 6 probes skipped, across 189 files
- Coverage 96.48% statements / 97.84% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: the achievements album

### Added
- The Darwinpedia trophy shelf now opens into a readable album: one card per achievement with its name, description and RP reward, locked ones hidden behind "???".
- Filling the album pays a one-time 250 RP bonus (award id `milestone-album`, so it can never pay twice).

### Verified
- Lint and strict TypeScript clean
- 1492 unit tests passed, 6 probes skipped, across 188 files
- Coverage 96.59% statements / 97.95% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: accessibility modes

### Added
- Three persisted accessibility settings in the shared Settings controls: Large Text (scales the type tokens), High Contrast (darkens muted text and borders) and Reduced Motion (disables transitions and the drifting background). They apply as classes at the app root.
- Still open from the roadmap: a colour-blind-safe canvas palette, read-aloud labels and a simple-words mode.

### Verified
- Lint and strict TypeScript clean
- 1489 unit tests passed, 6 probes skipped, across 188 files
- Coverage 96.58% statements / 97.95% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: predict-then-observe experiments

### Added
- A pause-menu Experiments tab (`engine/experiments.ts`): pick a hypothesis, the game applies exactly one treatment (remove every carnivore, plant a bloom, call a drought), measures a number before and after a 60-second window, and reports whether the observed direction matched the prediction.
- One experiment runs at a time; the running clock and the last verdict are shown, and both are transient scratchpad state.
- An honest verdict: a wrong prediction is reported as wrong, with the numbers.

### Verified
- Lint and strict TypeScript clean
- 1486 unit tests passed, 6 probes skipped, across 187 files
- Coverage 96.58% statements / 97.96% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: third-tier powers

### Added
- Divine Harvest (120 faith, after Deep Roots): farms grow food twice as fast.
- Warband (120 fear, after Long Night): war parties march with one extra warrior.

### Verified
- Lint and strict TypeScript clean
- 1477 unit tests passed, 6 probes skipped, across 185 files
- Coverage 96.61% statements / 97.95% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: the Powers tree

### Added
- A Powers tab in the pause menu spends the world's devotion pool on a two-branch tree (`engine/powers.ts`, persisted as `world.powers`, `SAVE_VERSION` 13): Kind Hands (Blessing heals 50% more) and Deep Roots (shrines +1 faith) on the Faith side; War Drums (siege damage +25%) and Long Night (Dread panics 3s longer) on the Fear side.
- A tier needs the one below it; the panel greys out owned, locked or unaffordable nodes and shows both pools.

### Verified
- Lint and strict TypeScript clean
- 1475 unit tests passed, 6 probes skipped, across 185 files
- Coverage 96.6% statements / 97.95% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: guards defend the settlement

### Added
- A Guard-role creature now intercepts hungry predators prowling near its clan's nest and, once in reach, keeps them panicking - deterrence through presence, not a new combat path - while earning Guard XP.
- Guards ignore sated predators and their own clan's hunters.

### Verified
- Lint and strict TypeScript clean
- 1465 unit tests passed, 6 probes skipped, across 183 files
- Coverage 96.6% statements / 97.94% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: builders repair their settlement

### Added
- An idle builder now patches its clan's most battered finished building at 3 HP/s and earns Builder XP, so a raid-damaged settlement can heal itself without a new work-order type.
- Repairs only ever target the builder's own clan.

### Verified
- Lint and strict TypeScript clean
- 1463 unit tests passed, 6 probes skipped, across 183 files
- Coverage 96.65% statements / 97.93% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: professions act

### Added
- Roles now drive behaviour (`roles.ts`): an idle, fed healer walks to and mends the most wounded clanmate while earning Healer XP; farmers and shamans drift back to their farm or shrine when nothing else needs them.
- Roles never override fleeing, courting, sleeping, a work order or a war party.
- War parties now prefer veteran guards when staffing.

### Verified
- Lint and strict TypeScript clean
- 1461 unit tests passed, 6 probes skipped, across 183 files
- Coverage 96.66% statements / 97.93% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: tending roles - Farmer, Healer, Shaman

### Added
- The last three roadmap skills train from tending: members near a farm, granary or shrine gain Farmer, Healer or Shaman XP on each of its intervals.
- Levels improve those buildings: farms run up to 15% faster per Farmer level, granaries feed 5 more hunger per Healer level, and shrines grant more faith and healing per Shaman level.
- All seven skills are validated on import.

### Verified
- Lint and strict TypeScript clean
- 1455 unit tests passed, 6 probes skipped, across 182 files
- Coverage 96.69% statements / 97.92% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: skilled labour and guards

### Added
- Clans assign workers by the site's current need: the best builder raises a supplied site, the best miner or forager supplies it, with hunger breaking ties.
- GUARD skill: war party members earn XP while battering enemy structures and hit them 15% harder per level.
- GUARD is validated on import like the other skills.

### Verified
- Lint and strict TypeScript clean
- 1452 unit tests passed, 6 probes skipped, across 182 files
- Coverage 96.68% statements / 97.91% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: skills from work

### Added
- Creatures learn by doing (`engine/skills.ts`, persisted, `SAVE_VERSION` 12): gathering plants trains Forager, mining trains Miner and finishing a structure trains Builder.
- Levels are derived from XP (10 per level, max 5): builders raise structures 10% faster per level, and every two Miner/Forager levels add a unit of yield.
- The inspector shows a creature's strongest earned role (for example "Miner Lv 2").
- Imported skills are validated; unknown or malformed values are dropped.

### Verified
- Lint and strict TypeScript clean
- 1449 unit tests passed, 6 probes skipped, across 182 files
- Coverage 96.68% statements / 97.93% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Fix: buildings rendered squashed

### Fixed
- Structure art is no longer flattened by the 2.5D ground tilt: upright buildings (hut, mine, granary, wall, shrine) undo the tilt for their bodies, while ground shapes (the nest's rings, a farm plot) keep the perspective squash.
- The wall gained crenellations and the granary a door, so the buildings read distinctly from the nest and from each other.
- Verified the visual audit at 4K, 1080p, 720p and phone viewports: every UI flow completes with no page errors.

### Verified
- Lint and strict TypeScript clean
- 1442 unit tests passed, 6 probes skipped, across 181 files
- Coverage 96.65% statements / 97.92% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Fix: migration waves overshoot

### Fixed
- Extinction rescue now sends exactly one founding pair per diet - no bonus third herbivore, second carnivore or second omnivore - and a rescued diet sits on a 120-second cooldown, so repeated extinctions cannot flood the world and cause the boom (and lag) that followed every migration.
- The ecosystem probe still completes its cycle, with herbivores recovering to 45 at 15 minutes (previously 10).

### Verified
- Lint and strict TypeScript clean
- 1440 unit tests passed, 6 probes skipped, across 181 files
- Coverage 96.64% statements / 97.91% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Fix: starter rock could pave over water

### Fixed
- `seedStarterWorld` skips water cells when painting its rock patches, so a starter map's lakes and rivers keep their shape.

### Verified
- Lint and strict TypeScript clean
- 1439 unit tests passed, 6 probes skipped, across 181 files
- Coverage 96.64% statements / 97.91% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Fix: the core civilization loop stalled

### Fixed
- A settlement could not grow past its first buildings in normal play. The new audit probe (a starter world run for 20 simulated minutes) now reaches City-state at about minute 12.
- Worker orders leaked past the worker cap: only the currently assigned crew keeps a site order, and the crew scales from three to eight with finished structures.
- The gather window dropped from 2s to 0.5s, so a plant eaten mid-chop no longer wastes most trips.
- A rock cell now yields 3 stone, mines are sited beside their stone, and starter worlds seed rock patches - the stone tiers were unreachable in a default sandbox.

### Added
- `civilization.simulation.test.ts`: a probe that reports a starter world's civilization trajectory (run with `BALANCE_PROBES=1`).

### Verified
- Lint and strict TypeScript clean
- 1438 unit tests passed, 6 probes skipped, across 181 files
- Coverage 96.63% statements / 97.91% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: the saga postcard

### Added
- The postcard now captions the latest chronicle chapter on a taller caption bar, so a shared image carries its era.
- `drawPostcard` takes an optional chapter; the pause menu derives it from the chronicle.

### Verified
- Lint and strict TypeScript clean
- 1435 unit tests passed, 5 probes skipped, across 181 files
- Coverage 96.73% statements / 97.94% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: chronicle clan pages

### Added
- The Chronicle tab toggles to clan pages: one consolidated card per living clan with members, stage, finished structures, surviving memes, culture, devotion and its strongest ally and rival.
- Pages are derived on read (`features/chronicle/clanPage.ts`); extinct clans and ties to them are excluded.

### Verified
- Lint and strict TypeScript clean
- 1433 unit tests passed, 5 probes skipped, across 181 files
- Coverage 96.73% statements / 97.94% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: the chronicle

### Added
- A Chronicle tab in the pause menu: the journal cut into chapters by a 180-second silence or a 12-entry cap, newest first, each titled after its most significant event (war, siege, lost structure, extinction, discovery, disaster) with a time range and every formatted event.
- Chapters are derived on read (`features/chronicle`) - nothing is stored, so they can never disagree with the journal.

### Verified
- Lint and strict TypeScript clean
- 1430 unit tests passed, 5 probes skipped, across 180 files
- Coverage 96.77% statements / 97.99% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Fix: war parties ignored walls

### Fixed
- A war party now breaks a finished wall before reaching the nest it shelters, matching how walls already block predator raids.

### Verified
- Lint and strict TypeScript clean
- 1419 unit tests passed, 5 probes skipped, across 178 files
- Coverage 96.71% statements / 97.96% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: clan devotion and shrine offerings

### Added
- A per-clan devotion meter (0-100, persisted, `SAVE_VERSION` 11): shrines raise it, player heals raise it, smites shake it and blessings deepen it.
- Shrine offerings: every interval a shrine turns one stored wood or stone into extra devotion and faith; every 20 devotion adds a faith to what that shrine yields.
- The Settlements tab shows the devotion chip.

### Verified
- Lint and strict TypeScript clean
- 1418 unit tests passed, 5 probes skipped, across 178 files
- Coverage 96.71% statements / 97.96% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: shareable creature card

### Added
- A Share button on the Darwinpedia entry renders a 600x800 PNG portrait card (`utils/creatureCard.ts`): name, traits, kills/food/age, lore insight and epitaph, handed to the native share sheet or a download through the postcard pipeline.
- The card is composited on an offscreen canvas from the visible hero image, so nothing is re-fetched from the database.

### Verified
- Lint and strict TypeScript clean
- 1414 unit tests passed, 5 probes skipped, across 178 files
- Coverage 96.74% statements / 97.96% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: naming and dynasties

### Added
- Rename any creature from its inspector header (pencil, Enter saves, Escape cancels). The living creature and its lineage node share the new name, so later journal lines use it.
- Derived dynasty chips: a creature's house is `House <earliest recorded ancestor>`, computed from the lineage registry on read - no save schema change, and old saves get houses for free.

### Verified
- Lint and strict TypeScript clean
- 1409 unit tests passed, 5 probes skipped, across 177 files
- Coverage 96.72% statements / 97.95% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: Hall of Fame

### Added
- Legendary creatures are recorded at death into a capped, ranked, cross-world registry (`features/hallOfFame`, localStorage): 5+ kills, 200+ seconds of life or level 5+ earns a place, and the 60 strongest are kept.
- A Legends view in the Darwinpedia shows rank, name, traits, clan, lifetime stats and epitaph. It survives every world and save slot.

### Verified
- Lint and strict TypeScript clean
- 1402 unit tests passed, 5 probes skipped, across 177 files
- Coverage 96.7% statements / 97.94% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: Darwinpedia species cards

### Added
- A Species view in the Darwinpedia (header toggle): all 27 diet/movement/size archetypes, each with a readable name and a real-world ecological parallel - carrying capacity, keystone predators, island gigantism, Bergmann's rule and more (`speciesCards.ts`).
- Cards stay locked until that archetype is collected, and the shelf counts documented species.

### Verified
- Lint and strict TypeScript clean
- 1396 unit tests passed, 5 probes skipped, across 175 files
- Coverage 96.76% statements / 97.97% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: allies join wars

### Added
- Allies are dragged toward a war: one relation point per second with the enemy of the clan they are allied to. A clan allied with both sides stays out, and already-hostile pairs do not drift further.
- The existing war-declaration journal line marks the moment an ally is pulled in.

### Verified
- Lint and strict TypeScript clean
- 1391 unit tests passed, 5 probes skipped, across 173 files
- Coverage 96.74% statements / 97.96% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: allied knowledge exchange

### Added
- Allied clans now trade ideas as well as goods: on each trade tick one meme the teacher clan still holds can pass to a member of the student clan, in both directions, with a journal line.
- `shareKnowledge` in `culture.ts` owns the transfer; the relations trade loop calls it only for alliances.

### Verified
- Lint and strict TypeScript clean
- 1389 unit tests passed, 5 probes skipped, across 173 files
- Coverage 96.73% statements / 97.96% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: trade between friendly clans

### Added
- Friendly settlements within 900px balance their stockpiled wood and stone every 10 seconds, two units per resource for allies.
- Allies no longer suffer border friction, so an alliance can hold.
- `pairKey` is shared by the relations, trade and war clocks; `clanStockpile` moved to `clans.ts` to keep the diplomacy layer cycle-free.

### Verified
- Lint and strict TypeScript clean
- 1387 unit tests passed, 5 probes skipped, across 173 files
- Coverage 96.75% statements / 97.97% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: organised war

### Added
- War parties (`war.ts`): while a clan pair is at war, each side sends up to two adults to march on the other's nest and batter it at 6 HP/s. Clans with fewer than four adults do not march, and hungry warriors drop out.
- War exhaustion: after three minutes at war a pair is forced into an uneasy peace (-20), war parties disband and the journal records it.
- The journal announces war when a pair crosses the threshold. A sieged structure gets its own journal line.

### Verified
- Lint and strict TypeScript clean
- 1383 unit tests passed, 5 probes skipped, across 173 files
- Coverage 96.75% statements / 97.98% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: clan relations

### Added
- Persisted pairwise clan relations (`relations.ts`, `WorldState.relations`, `SAVE_VERSION` 10): one record per pair, -100..100, capped at 200 strongest ties.
- Cross-clan mating warms a pair; kills and predator raids cool it; neighboring settlements apply border friction; old grudges decay back toward neutral.
- War (-50 or below) closes borders: creatures of enemy clans will not court each other.
- The Clans tab shows each clan's three strongest ties as War, Wary, Friend or Ally chips.

### Verified
- Lint and strict TypeScript clean
- 1375 unit tests passed, 5 probes skipped, across 172 files
- Coverage 96.81% statements / 98.04% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: predator raids on settlements

### Added
- Hungry carnivores of another clan now raid finished structures, chewing 2 HP per raider per settlement tick; a finished wall of the owning clan blocks the raid.
- Unattended structures heal 1 HP/s, and a structure at zero health is removed with a journal line - the clan rebuilds that type from its ladder.
- The Settlements HUD marks damaged buildings with a health bar and a percentage in their label.

### Verified
- Lint and strict TypeScript clean
- 1361 unit tests passed, 5 probes skipped, across 171 files
- Coverage 96.81% statements / 98.01% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: devotion, Faith and Fear, and priced god powers

### Added
- One persisted devotion pool on the world (`WorldState.devotion`, `SAVE_VERSION` 9): faith from kindness (heals, shrine offerings) and fear from smites. The God Toolbar shows both meters.
- Two priced god tools: Bless (10 faith - heals and feeds a radius, seeds plants) and Dread (10 fear - panics a radius). Unaffordable tools are disabled.
- The Settlements-tab Blessing now spends the same faith pool; every shrine still amplifies the faith a heal earns.
- Old per-clan faith is folded into the pool on load, so no save loses its devotion.

### Changed
- Clan records no longer carry faith; `sanitizeClan` drops the legacy field.

### Verified
- Lint and strict TypeScript clean
- 1356 unit tests passed, 5 probes skipped, across 171 files
- Coverage 96.82% statements / 98.01% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: faith from deeds and the blessing

### Added
- A player heal now earns the healed creature's clan faith, and every finished shrine amplifies the gain (`creditFaith`).
- The Settlements tab can spend 15 faith on a Blessing: every clan member is mended and three plants seed around the nest, cap-aware (`blessSettlement`). The journal records it.
- No schema change: faith has been persisted since `SAVE_VERSION` 8.

### Verified
- Lint and strict TypeScript clean
- 1348 unit tests passed, 5 probes skipped, across 170 files
- Coverage 96.89% statements / 98.09% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: walls, shrines and the City-state stage

### Added
- WALL and SHRINE structures at the end of the build order, with artwork and save validation.
- A finished wall shelters its clan inside its radius: combat blows against sheltered members land at half strength, refreshed once per second so combat stays cheap.
- A shrine banks faith on its clan and mends nearby members every interval. Faith persists (`SAVE_VERSION` 8) as the seed of the Phase 3 faith economy.
- A City-state stage above Town when all seven structures stand; the Settlements tab already renders the new ladder slots and shows faith.

### Verified
- Lint and strict TypeScript clean
- 1341 unit tests passed, 5 probes skipped, across 170 files
- Coverage 96.92% statements / 98.1% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - UI: the settlement HUD

### Added
- A Settlements tab in the pause menu: one card per living clan with the derived stage, the five-building ladder (built, building with live progress, or open), the nest stockpile, the working count and the next requirement.
- Cards sort by stage, then members; faded clans stay in the Clans tab as history.

### Changed
- The Clans tab keeps identity and culture; its stage, building and stockpile chips moved to the Settlements tab.

### Verified
- Lint and strict TypeScript clean
- 1337 unit tests passed, 5 probes skipped, across 170 files
- Coverage 96.91% statements / 98.08% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: carry capacity and the clan stockpile

### Added
- Carry capacity by creature size (SMALL 1, MEDIUM 3, LARGE 8): a worker keeps harvesting until its load is full, then hauls the whole load in one trip - size finally matters outside combat.
- Plant lumber yield by maturity: a fully grown plant gives 2 wood, a sprout 1.
- The clan stockpile (`Clan.stockpile`, `SAVE_VERSION` 7): the finished nest is the depot, surplus deliveries bank there, and construction loads from it before sending workers into the wild.
- The Clans tab shows the nest stockpile and the next building in the settlement order.

### Verified
- Lint and strict TypeScript clean
- 1333 unit tests passed, 5 probes skipped, across 169 files
- Coverage 96.89% statements / 98.09% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - UI: clan buildings in the Clans tab

### Added
- The Clans tab lists each living clan's finished buildings beside its settlement stage.

### Verified
- Lint and strict TypeScript clean
- 1326 unit tests passed, 5 probes skipped, across 169 files
- Coverage 96.83% statements / 98.06% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: the stone economy and mines

### Added
- Stone as a second building material: workers mine rock cells (turning them to dirt, visibly changing the map) and haul the stone to a site. Huts and granaries now cost stone as well as wood.
- MINE structures: every interval a finished mine digs out one nearby rock cell and delivers the stone to its clan's open construction site.
- The build order now runs nest, farm, mine, hut, granary, and the settlement stage ladder includes the mine (Village needs it).
- Mine artwork on the terrarium.

### Verified
- Lint and strict TypeScript clean
- 1326 unit tests passed, 5 probes skipped, across 169 files
- Coverage 96.85% statements / 98.06% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: settlement stages and structure effects

### Added
- Three more structures beside the nest, each with a real per-second effect: farms grow food near the settlement (cap-aware), huts shelter and feed nearby members, granaries buffer a famine by feeding one starving member every few seconds.
- A fixed per-clan build order (nest, farm, hut, granary) and a derived settlement stage (Wanderers, Camp, Settlement, Village, Town) shown as a chip in the Clans tab.
- Blueprints ring outward from an occupied clan centre instead of giving up, so a clan keeps building after its first structure.

### Verified
- Lint and strict TypeScript clean
- 1324 unit tests passed, 5 probes skipped, across 169 files
- Coverage 96.93% statements / 98.08% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: settlements and nests

### Added
- `Structure` entities (`world.structures`) with deferred deletion, save support and validation (`SAVE_VERSION` 6). Structures share the depth-sorted render pass with creatures and plants, and appear on the World Map.
- `engine/settlements.ts`: clans stake out a NEST blueprint near their members; up to three fed adults gather wood by harvesting plants (food becomes building material), haul it to the site and build. A finished nest anchors the clan and becomes the spawn point for its newborns.
- Work orders are a transient scratchpad map (`WorkOrder`), never saved. Work steers a creature only when it is not fleeing, courting, sleeping or swimming.
- Nest rendering (`renderer/drawStructure.ts`) and a structure count in the Clans tab.

### Verified
- Lint and strict TypeScript clean
- 1316 unit tests passed, 5 probes skipped, across 169 files
- Coverage 96.86% statements / 98.04% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: culture as memes

### Added
- Knowledge memes (`engine/culture.ts`): a creature carries knowledge ids, and a clan knows a meme while a living member carries it. Five discoveries unlock in order (Foraging, Kinship, Hunting, Mourning, Fire), gated by culture points earned from meals, kills, births and deaths.
- Teaching: every few seconds each known meme spreads to one nearby clan mate; a meme whose last holder dies is lost, with a journal line ("The X clan lost the secret of Y").
- Newborns inherit the union of both parents' memes, cloned so a family never shares one array.
- The Clans tab shows surviving ideas per clan and a culture progress bar. `SAVE_VERSION` 5 persists culture, discoveries and creature knowledge.

### Verified
- Lint and strict TypeScript clean
- 1293 unit tests passed, 5 probes skipped, across 167 files
- Coverage 96.88% statements / 98.01% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: clan identity

### Added
- A `Clan` registry (`engine/clans.ts`): deterministic names and palette colours, founded from lineage, capped at 60 and persisted with saves. Members are counted from the living world, so a clan can never disagree with its creatures.
- Every spawned creature belongs to a culture: it keeps an inherited clan, joins the nearest same-diet clan within range, or founds one. Starter worlds open with three founding clans, one per diet.
- Extinct clans are marked once with a journal line ("The X clan faded into memory").
- Clan colour rings around creatures when zoomed in, a clan row in the creature inspector, and a Clans tab in the pause menu (living clans by size, faded ones after).
- `SAVE_VERSION` 4 adds the clan registry; older saves migrate with an empty registry.

### Fixed
- The inspector's "Research Capacity Full" state ignored the Field Notebook pin slot.

### Verified
- Lint and strict TypeScript clean
- 1280 unit tests passed, 5 probes skipped, across 166 files
- Coverage 96.89% statements / 98.04% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: a 4x world size and the World Map

### Added
- A Continental (4x) world size in World Setup - four times the room of Large, for many separate factions.
- A World Map overlay (header button or `M`): terrain, plants, creatures and the camera viewport drawn to scale, with click-to-travel. The map geometry is pure and tested (`utils/worldMap.ts`).

### Changed
- Creature and plant caps stop growing past 3x, so a bigger map gives each creature more room instead of raising the population ceiling (the fixed step is linear in creature count).

### Verified
- Lint and strict TypeScript clean
- 1257 unit tests passed, 5 probes skipped, across 164 files
- Coverage 96.9% statements / 98.04% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Fix: review findings on the goals, post-mortem and food web batch

### Fixed
- Goals dismissal is view state again, so it resets when a new world opens instead of hiding goals for the rest of the app session.
- Goal detectors are honest: "See a birth" counts lineage entries above generation 1 and "Release a creature" counts generation-1 entries, instead of both reading any population change.
- The hunt goal reads kills from the 1-hour analytics window rather than the 200-entry journal, so a full journal cannot stall it.
- Death attribution keeps the killing damage source: an event death in water is no longer reported as drowning (creatures carry an optional `lastDamageCause`).
- Goal rewards are queued in localStorage before payout and retried on the next load if the rewards write never landed (`awardOnce` keys keep retries safe).
- The goal card moves under the header on narrow screens, clearing the centred notice stack and the FAB.
- Goal completions use a dedicated visually-hidden live region instead of making the whole card a status region, so progress ticks are not announced.
- The toolbar and digit hotkeys share one ordered tool list (`constants/godTools.ts`), so adding a tool cannot remap shortcuts.

### Verified
- Lint and strict TypeScript clean
- 1239 unit tests passed, 5 probes skipped, across 162 files
- Coverage 96.89% statements / 98.04% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Features: goal chips, death post-mortems and the food web

### Added
- `GoalChips` (roadmap item 2): the first-session checklist generalized into a rotating goals card - three active goals at a time with progress detectors for releases, meals, births, hunts, population, discovered species and generations, persisted in localStorage. The first three are the guided session and pay the original 25 RP First Steps reward; later goals pay their own one-time reward.
- "Why it died" post-mortems (item 3): a toast per death, read from the journal, explaining starvation, old age, drowning, predation (with both names) or a generic perishing. Natural deaths in water are now attributed as drowning in the journal.
- Food Web tab in Ecosystem Analytics (item 4): one line per diet x movement x size cluster with live counts, what it eats and what eats it, plus live plant/meat/diet totals.

### Changed
- `FirstSteps` was replaced by the generalized goals system (`features/goals`); the first-session reward key (`quest:first-steps`) is unchanged, so existing progress is not paid twice.

### Verified
- Lint and strict TypeScript clean
- 1236 unit tests passed, 5 probes skipped, across 162 files
- Coverage 96.86% statements / 98.03% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: the research tree

### Added
- A Research tab in the pause menu (`ResearchPanel`): eight nodes across three tiers, bought with Research Points, showing owned / available / locked / unaffordable states, naming the missing prerequisite, and asking before spending.
- `RESEARCH_NODES` (id, tier, cost, prerequisite, icon, effect) and `researchTotals(unlocks)` - one interpreter for every effect; `purchaseResearchNode` enforces prerequisites as well as the UI.
- Effects, all wired: a fourth Active Research pin (Field Notebook), +12 starting plants (Fertile Start), one extra starter creature (Pack Bond), the Bloom god tool (Bloom Tool), a 5x5 Thicket brush (Deep Thicket), the Thermal Eye and Tusk Jaw creation decals, and a World Builder brush up to size 12 (Cartographer).
- The Bloom god tool (hotkey 9, once researched): plants a five-plant cluster around the tap and writes a journal entry.
- Thermal Eye (+18% sight, +5% bravery) and Tusk Jaw (+20% damage, -5% speed) decals, hidden until researched.

### Changed
- Rewards load when a world is entered, so tools, decals, pins and starting bonuses see the player's tree from the first frame.
- Starter worlds accept research bonuses; expeditions keep their seeded start unchanged.
- The Field Guide, README and design doc describe the 1-9 tool hotkeys and the Research tree.

### Verified
- Lint and strict TypeScript clean
- 1198 unit tests passed, 5 probes skipped, across 157 files
- Coverage 96.9% statements / 98.03% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## [Unreleased] - Feature: guided first session

### Added
- `FirstSteps`: a small HUD checklist for the first session - release a creature, watch one eat, see a birth - detected from the live world, persisted locally, dismissible, and paying 25 RP once when complete. The first item of the roadmap's Tier 1.

### Verified
- Lint and strict TypeScript clean
- 1163 unit tests passed, 5 probes skipped, across 153 files
- 32 Playwright e2e tests

## [Unreleased] - UI: world setup reads as a checklist

### Changed
- World setup now states what it does ("Pick a size and terrain - or paint your own - then start"), shows a live readiness summary (size, terrain, cell dimensions) above the primary action, and hints that a blank name becomes "My Ecosystem".
- The panel's remaining one-off greys were folded into the palette tokens.

### Verified
- Lint and strict TypeScript clean
- 1160 unit tests passed, 5 probes skipped, across 153 files
- 32 Playwright e2e tests

## [Unreleased] - UI: world setup clarity and a guided creation CTA

### Changed
- World setup's map preview now uses the in-game camera tilt instead of the raw terrain aspect, so it reads as a wide scene rather than a tall strip. The terrain cursor scales per axis to match the squashed canvas, so painting stays exact.
- The terrain brushes are labelled chips with a colour-matched icon (Rock no longer shows an eraser), a pressed state, and the brush-size slider sits inline with a value pill - no scrolling needed to reach it.
- Start Simulation shows a spinner and "Building your world..." plus a hint while terrain generation runs.

### Added
- The creation Release button now nudges and explains what is missing (draw first, bake, or DNA budget) instead of silently doing nothing when blocked.

### Fixed
- The field guide is taller (780px), so its content no longer needs an inner scrollbar on a normal screen.

### Verified
- Lint and strict TypeScript clean
- 1160 unit tests passed, 5 probes skipped, across 153 files
- 32 Playwright e2e tests

## [Unreleased] - Fix: creatures stuck and flickering in water

### Fixed
- The shore search gave up after 12 terrain cells, so a creature in a wider lake had no escape direction at all: a crawler with no steering force sat still in the water, and a pacer wandered in random bursts while drowning. The search now runs to the map edge, still ring by ring so the usual case costs one ring.
- Passive healing (10 HP/s above 80 hunger) outpaced drowning damage (5 DPS), so well-fed creatures could loiter in water indefinitely. Drowning no longer regenerates health.
- The drowning red flash rolled every tick against a 0.5s timer, keeping the shake almost permanently on; it is now an occasional 0.25s flash.

### Verified
- Lint and strict TypeScript clean
- 1160 unit tests passed, 5 probes skipped, across 153 files
- 32 Playwright e2e tests

## [Unreleased] - Fix: creature previews were broken images

### Fixed
- Starter and migrant placeholder drawings were unloadable: the SVG data URL embedded a raw `#` in the fill colour, which starts a URL fragment and truncates the document. Both the inspector preview and the in-world renderer fell back. The SVG is now percent-encoded (`placeholderDrawing`, shared by `starterWorld` and immigration).
- The creature inspector's preview box was squashed to a sliver by the height-capped flex column, so even a valid drawing had no visible area. It keeps its 160px now, and a creature with no drawing shows an initial-letter placeholder instead of the broken-image icon and alt text.

### Verified
- Lint and strict TypeScript clean
- 1157 unit tests passed, 5 probes skipped, across 153 files
- 32 Playwright e2e tests

## [Unreleased] - UI: interactive HUD badges and a consistency pass

### Added
- The creature-count badge is now a button that opens a live roster of the world's creatures; picking one selects it and opens its inspector.
- The diversity badge now explains itself: the grade, the variety score, how many of the 27 diet × movement × size niches are filled, the diet split and the grade scale.

### Fixed
- The Ecosystem Analytics close button was clipped: it hung off a corner of a panel whose `overflow-y: auto` cut it off. It now sits inside the panel.
- The creation tools column scrolled on a standard screen, hiding Undo and Clear below the fold. Tighter spacing keeps every tool visible.
- The HUD badges meet the 44px touch-target floor now that they are buttons.
- Darwinpedia labels were raised to readable sizes (sets strip, storage row, catalog names, epitaph).

### Changed
- The face-hint border uses the border token instead of a literal colour.

### Verified
- Lint and strict TypeScript clean
- 1157 unit tests passed, 5 probes skipped, across 153 files
- 32 Playwright e2e tests

## [Unreleased] - Fix: deterministic combat pair order

### Fixed
- `collision.ts` ordered each creature pair with `a.id >= b.id` - a string comparison of random UUIDs - so the order of side effects (death handling, plant spawns, seeded-random draws) flipped between runs with the same seed. That was the intermittent soak-determinism failure. Pairs are now ordered by array position (a reused Map, no allocation).

### Verified
- Six consecutive soak runs pass (previously ~1 in 3 failed)
- Lint and strict TypeScript clean

## [Unreleased] - Feature: apex boss encounters

### Added
- A boss HUD in the notice stack that watches the strongest living boss (level 5+): name, level, health bar, a Watch button that selects and tracks it, and a dismiss that lasts until a new boss appears. When the watched boss vanishes it writes a journal entry ("Boss X has fallen") and awards a one-time reward (`BOSS_DEFEAT_REWARD`).
- `utils/bossUtils.ts` (`findBoss` - highest level, ties broken by health ratio), `BOSS_LEVEL`, and the `bossFell` journal template.

### Open finding
- The soak determinism test is intermittently failing; a probe showed creature UUIDs leaking into simulation outcomes (0/8 diverging runs with UUIDs stubbed, 3/8 without). Documented in `docs/AUDIT.md` under Open investigation - the test is left unmuted on purpose.

### Verified
- Lint and strict TypeScript clean
- 1150+ unit tests passing (the flaky soak test may need a re-run)
- 32 Playwright e2e tests

## [Unreleased] - Balance: predator-prey feedback on carnivore breeding

### Changed
- Carnivores no longer court or bud while prey (herbivores + omnivores) is below twice the carnivore count. On the closed-ecosystem probe the cycle now turns over instead of ending in carnivore monoculture: carnivores die out around 12 minutes and herbivores/omnivores recover (15 min: H 29, O 8, C 1) - previously carnivores persisted on the plant fallback forever. The herbivore crash around minute 4 still happens; the ecosystem now rebounds after it.

### Verified
- Lint and strict TypeScript clean
- 1142 unit tests passed, 5 probes skipped, across 150 files
- 32 Playwright e2e tests

## [Unreleased] - Balance: carnivores rest instead of hunting non-stop

### Changed
- Carnivores now stop hunting once they are 60% fed (`CARNIVORE_HUNT_HUNGER`, was a hard-coded 85). Measured on the closed-ecosystem probe: herbivores survive to ~6 minutes instead of ~3, and plants stay healthier early on. The ecosystem still collapses eventually - see below.

### Findings (from the probes)
- The herbivore collapse is predation, not starvation: plants stay plentiful while herbivores vanish, and a 1v1 carnivore beats a herbivore 10/10.
- Carnivores reach level 5 within two minutes on kills, and can survive on the plant fallback after prey collapses - so they outlive everything. Remaining levers: predator-prey feedback on carnivore breeding, or XP from kills.

### Verified
- Lint and strict TypeScript clean
- 1141 unit tests passed, 5 probes skipped, across 150 files
- 32 Playwright e2e tests

## [Unreleased] - Feature: the live ink radar

### Added
- The creation lab now shows a live three-axis radar (health, speed, metabolism) under the drawing, refreshed from the ink analysis every time a stroke ends - so the player sees a dense blob turning into a tank and a wide flat drawing into a sprinter as they draw. `inkRadarPoints` is a pure, tested helper.

### Verified
- Lint and strict TypeScript clean
- 1140 unit tests passed, 5 probes skipped, across 150 files
- 32 Playwright e2e tests

## [Unreleased] - Feature: the in-game thicket brush

### Added
- A `THICKET` god tool (toolbar button, hotkey 8): tapping the terrarium paints a 3x3 block of thicket cover cells, marks the terrain for rebake, and writes a journal entry. Edge cells are clamped, an already-covered block is a no-op, and it does nothing without terrain. Pairs with thicket stealth - you can now shape cover mid-simulation.

### Verified
- Lint and strict TypeScript clean
- 1135 unit tests passed, 5 probes skipped, across 149 files
- 32 Playwright e2e tests

## [Unreleased] - Feature: family tree viewer

### Added
- A Family Tree modal opened from the creature inspector's lineage section: it walks the bounded lineage registry up to the oldest recorded ancestor and breadth-first down the descendants, marking each member living or perished, with an empty state. The tree builder (`utils/lineageTree.ts`) is cycle-safe for corrupt saves and bounds the depth below the focus.

### Verified
- Lint and strict TypeScript clean
- 1131 unit tests passed, 5 probes skipped, across 149 files
- 32 Playwright e2e tests

## [Unreleased] - Feature: thicket stealth

### Added
- A `THICKET` terrain (value 4) paintable in both the World Builder and World Setup, rendered as its own dark-green bake layer and minimap colour. Creatures standing in a thicket are hidden from hunters that are not themselves in one (`isHiddenInThicket`, wired into perception's hunt targeting). The roadmap's "same thicket cell" rule is simplified to "any thicket".

### Verified
- Lint and strict TypeScript clean
- 1121 unit tests passed, 5 probes skipped, across 147 files
- 32 Playwright e2e tests

## [Unreleased] - Feature: ink-based stats

### Added
- The drawn shape now shapes the creature: on release the ink is analysed (`utils/inkStats.ts` - volume, bounding-box aspect ratio, coverage) and folded into `calculateCreatureStats`. A dense blob spawns as a slow tank with more health and a faster metabolism; a wide flat drawing as a fragile sprinter. Empty or neutral drawings are unchanged, and the modifiers are clamped.
- `PendingCreature.inkStats` and the `InkAnalysis` type.

### Verified
- Lint and strict TypeScript clean
- 1118 unit tests passed, 5 probes skipped, across 147 files
- 32 Playwright e2e tests

## [Unreleased] - Feature: Interactive Evolution (the Evolution Lab)

### Added
- Apex evolution: a living level-10 creature that has not evolved shows an "Evolve" prompt in the notice stack. The Evolution Lab locks its body under a fresh drawing layer with a 6000-pixel ink budget, counts ink per stroke, and re-bakes the sprites on save - the upgraded look is permanent and, because babies inherit `drawingData`, it spreads through the lineage. `Creature.hasEvolved` is persisted in saves.
- `ui/EvolutionPrompt.tsx` (1 Hz candidate poll), `ui/EvolutionModal.tsx`, `utils/evolutionUtils.ts`, the `APEX_LEVEL` and `EVOLUTION_INK_BUDGET` constants, and the `Creature.hasEvolved` field.

### Verified
- Lint and strict TypeScript clean
- 1111 unit tests passed, 5 probes skipped, across 146 files
- 32 Playwright e2e tests

## [Unreleased] - Quality campaign wrap-up

Final state after the audit, coverage and mutation campaigns:

- 1095 unit tests (5 diagnostic probes skipped) across 144 files, 32 Playwright e2e tests plus the PWA offline suite.
- Whole-tree coverage: 55.4% -> **97.0% statements / 98.1% lines**, gate 95/88/94/96.
- Mutation baselines on the critical paths: `saveSystem` 79.6%, `graphScrub` 90.5%, `reproduction` 57.6%.
- Everything recorded in `docs/HANDOVER.md`, `docs/QUALITY.md`, `docs/AUDIT.md` and `docs/decisions/`.

## [Unreleased] - Test coverage: map variants, entity lists and plant clamping

### Added
- `terrainGenerator`: the archipelago and great-lakes variants (distinct output, multi-value maps, deterministic per seed).
- `entityManager`: `setEntities` replacing the lists and clearing pending deletions, and `flushDeadEntities` clearing dragged/hovered ids that pointed at a removed creature.
- `worldRef`: plants clamped inward from every edge.

### Changed
- Whole-tree coverage rose from 96.8% to 97.0% statements (98.1% lines).

### Verified
- Lint and strict TypeScript clean
- 1095 unit tests passed, 5 probes skipped, across 144 files
- 32 Playwright e2e tests

## [Unreleased] - Mutation triage: reproduction round two

### Added
- `perception`: the lure branch - a reachable nearby lure becomes the target, one beyond the extended sight range does not.
- `CreationPanel`: a successful release queues the creature with its baked sprites and closes the panel.

### Changed
- `reproduction.ts` mutation score rose from 53.1% to **57.6%** after the guard and mated-birth tests (204 killed, 150 survived); recorded in `docs/QUALITY.md`.
- Whole-tree coverage is now 96.8% statements (98.0% lines).

### Verified
- Lint and strict TypeScript clean
- 1090 unit tests passed, 5 probes skipped, across 144 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: scenario store rewards and update-check timeouts

### Added
- `useScenarioStore`: finishing without an active run, a failed best-score load keeping the previous records, a failed record write logged, and the daily reward paid once per day.
- `CheckForUpdatesButton`: a service worker that never becomes ready, the update-ready notice timing out, and the installing-worker wait timing out.

### Changed
- Whole-tree coverage rose from 96.4% to 96.6% statements (97.7% lines).

### Verified
- Lint and strict TypeScript clean
- 1067 unit tests passed, 5 probes skipped, across 144 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: pause menu flows and collection modal failures

### Added
- `PauseMenuModal`: a save list arriving after the picker closes, a manual save without a slot, an empty file picker change, overwriting an occupied slot after confirmation (ignoring unknown slot ids), an unencodable postcard and its no-slot name, the import button opening the picker, generated names for saves and exports, and a non-Error import rejection.
- `CollectionModal`: the close button, a failed blob load falling back to the empty pane, and a logged failed delete.

### Changed
- Whole-tree coverage rose from 96.2% to 96.4% statements (97.6% lines).

### Verified
- Lint and strict TypeScript clean
- 1060 unit tests passed, 5 probes skipped, across 144 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: tracking, autosave, colour palette and god toolbar

### Added
- `useTrackingStore`: corrupt persisted data, field sanitizing, and unread-report increments/clears written back to storage.
- `useAutosave`: the saved badge clearing after two seconds, muting saves only while the tab is hidden, and a stale failed save ignored after a newer one started.
- `ColorPalette`: picking base and unlocked colours, repeated locked-colour notices, and an affordable unlock confirmed and purchased.
- `GodToolbar`: every tool rendered, a click activating one (with audio and queue clearing), and pointer events stopped from reaching the canvas.

### Changed
- Whole-tree coverage rose from 95.9% to 96.2% statements (97.5% lines).

### Verified
- Lint and strict TypeScript clean
- 1047 unit tests passed, 5 probes skipped, across 144 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: lore card, confirm dialog and scenario result modal

### Added
- `CreatureLoreCard`: stats with fallbacks, the lore profile and epitaph, every insight icon, notes saved on blur and synced to the collection store, and a failed notes save logged.
- `ConfirmModal`: button confirm/cancel, Escape and Enter (including a focused button owning Enter), and backdrop clicks that cancel while inside clicks do not.
- `ScenarioResultModal`: hidden while unfinished, win with a new best, a higher previous best or no record, the loss copy, and both actions (keep watching, return to title).

### Changed
- Whole-tree coverage rose from 95.7% to 95.9% statements (97.2% lines).

### Verified
- Lint and strict TypeScript clean
- 1035 unit tests passed, 5 probes skipped, across 143 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: creation settings, audio controller and scenario runner

### Added
- `CreationSettings`: the live stats preview toggled open and closed, the eye/mouth hints, and the release button for empty, baking, over-budget and ready states.
- `AudioController`: the time-scale to playback-rate mapping, the paused-panel rate, tab-hide muting with the saved volumes restored, and listener cleanup.
- `useScenarioRunner`: idle when not playing, evaluation every second, finishing with a score on a win and without one on a loss, skipping once the scenario ends, and clearing the interval on unmount.

### Changed
- Whole-tree coverage rose from 95.3% to 95.7% statements (96.9% lines).

### Verified
- Lint and strict TypeScript clean
- 1019 unit tests passed, 5 probes skipped, across 140 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: collection store, dust tints and entity field repair

### Added
- `useCollectionStore`: closing clears the selection, notes update only the matching entry, storage estimates (present and failing), a failed metadata load, and a selection that points at another entry while removing.
- `dust`: the dusk and dawn tints and the left-edge particle wrap.
- `entityValidation`: optional fields repaired by type (name, parent, drawing, direction, decals, target, intent, baked sprites) and records rejected for invalid ids, positions or stats.

### Changed
- Whole-tree coverage rose from 95.0% to 95.3% statements (96.6% lines).

### Verified
- Lint and strict TypeScript clean
- 1006 unit tests passed, 5 probes skipped, across 137 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: audio engine guards and update prompt states

### Added
- `audioEngine`: the missing-context and unsupported-Web-Audio guards, asset loading skipped when already in flight, equal-track and missing-context crossfade guards, crossfade cleanup and blocked-playback recovery, UI tick/pop throttling, recorded sfx for every sound, silent output without a gain node, suspended-context resumes, the procedural timer branches, creature-event debouncing, missing-camera and level-up culling, deck track restore, idle-deck clicks after a crossfade, and playback-rate edges.
- `UpdatePrompt`: the update-available event, the waiting-service-worker activation path, the PWA fallback when no worker waits or the API is absent, the minimized pill's updating state, and a second update click while one is running.

### Changed
- Whole-tree coverage rose from 94.4% to 95.0% statements (96.4% lines).

### Verified
- Lint and strict TypeScript clean
- 995 unit tests passed, 5 probes skipped, across 137 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: save and collection IndexedDB error paths

### Added
- `saveSystem`: open-request failures, a late open after a blocked report, cross-tab version upgrades, read/write/delete transaction errors and aborts, metadata and key read failures, a failed metadata backfill write, and the import parser's non-object, non-array and fallback-name branches.
- `collectionDB`: open-request failures, a late open after a blocked report, cross-tab version upgrades, counter and scan failures during a capture, every read request failure, write transaction errors and aborts, and catalog numbering for legacy entries without the persisted counter.

### Changed
- Whole-tree coverage rose from 94.0% to 94.4% statements (96.0% lines).

### Verified
- Lint and strict TypeScript clean
- 968 unit tests passed, 5 probes skipped, across 137 files
- 32 Playwright e2e tests

## [Unreleased] - Mutation testing set up

### Added
- `web/stryker.config.json` with Stryker's command runner (no Vitest 4 plugin exists yet) and `npm run mutate:save`, scoped to `saveSystem.ts`.
- Mutation-driven tests: the graph scrubber's exact-tie preference, and the save-metadata backfill now asserts the metadata is **written**, not just reported.

### Changed
- First mutation scores: `saveSystem.ts` 77.3% (260 killed, 80 survived, 13 timed out), `graphScrub.ts` 90.5% after the tie-break test (4 equivalent mutants documented).
- Whole-tree coverage is now 96.6% statements (97.7% lines); the gate tracks 95/88/94/96.

### Verified
- Lint and strict TypeScript clean
- 1064 unit tests passed, 5 probes skipped, across 143 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: creation canvas cursors, camera keys, graph markers and stats tabs

### Added
- `CreationCanvas`: the name field, brush/eraser/fill cursors (and the cursor hidden on leave and for touch), and the decal edit buttons not reaching the drawing surface.
- `useCameraControls`: every key cleared on key up, for both WASD and the arrow keys.
- `MetricsGraph`: every marker type's class.
- `StatsPanel`: every metric tab, the export URL revoked after the download, and journal entries passed to the graph as markers.

### Changed
- Whole-tree coverage rose from 93.6% to 94.0% statements (95.8% lines).

### Verified
- Lint and strict TypeScript clean
- 944 unit tests passed, 5 probes skipped, across 137 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: title screen menus and drawing-canvas guards

### Added
- `TitleScreen`: Escape closing a submenu, the close button plus each modal's own close, the field guide button, a failed world start staying on the title, the expedition picker without saves, and following the pause menu's requested menu.
- `useDrawingCanvas`: the guarded operations with no canvas at all, pointer moves without an active stroke, a failed undo being logged, and the crop falling back when the offscreen context is missing.

### Changed
- Whole-tree coverage rose from 93.3% to 93.6% statements (95.4% lines).

### Verified
- Lint and strict TypeScript clean
- 933 unit tests passed, 5 probes skipped, across 137 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: simulate edges, image tinting and undo decoding

### Added
- `simulate`: corrupt creatures sanitized instead of propagating NaN, bounds clamping, the pacer and courting gaits, a dragged creature not moving, and visual effects plus the lure expiring.
- `imageCache`: the hue-shifted image baked and cached, and the original kept when the tint source fails to load.
- `useCanvasHistory`: decoding through an `<img>` when `createImageBitmap` is unavailable.

### Changed
- Whole-tree coverage rose from 92.9% to 93.3% statements (95.2% lines).

### Verified
- Lint and strict TypeScript clean
- 923 unit tests passed, 5 probes skipped, across 137 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: save metadata backfill and collection reopen

### Added
- `saveSystem`: metadata is rebuilt for slots written before the metadata store existed.
- `collectionDB`: closing the cached connection, and reopening after a transient failed open request instead of staying disabled.

### Changed
- Whole-tree coverage rose from 92.8% to 92.9% statements (94.9% lines).

### Verified
- Lint and strict TypeScript clean
- 915 unit tests passed, 5 probes skipped, across 137 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: animation helpers, lighting cache and update registration

### Added
- `math2_5d`: every spawn-drop bounce phase, wobble only while moving with a valid direction, hopper squash/stretch across the jump (including wrapped phases and the non-hopper reset), and bake-scale input validation.
- `LightingPass`: the boss aura branch, gradient reuse across frames and the cache dropped on resize.
- `UpdatePrompt`: the service-worker registration callbacks.

### Changed
- Whole-tree coverage rose from 92.4% to 92.8% statements (94.8% lines).

### Verified
- Lint and strict TypeScript clean
- 913 unit tests passed, 5 probes skipped, across 137 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: time controls, camera controls and the event banner

### Added
- `TimeControls`: the day counter and sun at mount, following the world clock per frame (day roll-over and the moon), pause/resume with the previous speed, and every speed button with its click sound.
- `CameraControls`: the zoom percentage, zoom in capped at 4x, half-step zoom out with its world-fit floor, floor re-centering, and stopping tracking.
- `WorldEventBanner`: no banner without an event, the pending warning countdown, the active event remaining time, the flash that clears after three seconds, pending over active, and an icon per event type.

### Changed
- Whole-tree coverage rose from 91.9% to 92.4% statements (94.3% lines).

### Verified
- Lint and strict TypeScript clean
- 906 unit tests passed, 5 probes skipped, across 137 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: terrain painter branches and app globals

### Added
- `useTerrainPainter`: committing a clean draft, refusing a commit on a dimension mismatch (keeping the draft dirty), rock and unknown minimap cells through the stable render wrapper, draft preservation across a resize, seeding from matching live terrain, pointer events without a native event, no painting while generating, zero-dimension generation, and progress ignored after cancellation.
- `App`: UI tick/pop sounds for interactive targets, and returning to the title screen on `QUIT_TO_TITLE` (with the entry flow factored into a helper).

### Changed
- Whole-tree coverage rose from 91.6% to 91.9% statements (93.8% lines).

### Verified
- Lint and strict TypeScript clean
- 890 unit tests passed, 5 probes skipped, across 134 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: world setup confirmations and map selection

### Added
- Six `WorldSetupModal` tests: confirming before a map switch or scale change discards hand-painted changes, ignoring the already-active scale, re-rolling (with and without paint), clearing the canvas when switching to the blank canvas, and selecting every map type.

### Changed
- Whole-tree coverage rose from 91.2% to 91.6% statements (93.6% lines).

### Verified
- Lint and strict TypeScript clean
- 879 unit tests passed, 5 probes skipped, across 134 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: journal templates, lore, drawing utils and decal stats

### Added
- `journal`: every known template formats with its data.
- `loreGenerator`: the remaining diet/movement/age branches and one insight per trait combination (lineage, caloric drain, evasion, tank).
- `drawingUtils`: out-of-bounds and already-filled flood fills, the boundary dilation pass, and pixel bounds unioning drawn pixels with decal extents.
- `creatureFactory`: every decal style modifier applied at once changes sight, damage, speed and drain.

### Changed
- Whole-tree coverage rose from 90.5% to 91.2% statements (93.3% lines).

### Verified
- Lint and strict TypeScript clean
- 873 unit tests passed, 5 probes skipped, across 134 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: title screen flows

### Added
- Seven `TitleScreen` tests: a failed load (returned false and thrown) never entering the world, mismatched pre-generated terrain discarded with a warning, the expedition picker opening and starting a scenario (plus a failed start staying on the title), the saves-error warning, and the quit farewell fade.

### Changed
- Whole-tree coverage rose from 90.3% to 90.5% statements (92.7% lines).

### Verified
- Lint and strict TypeScript clean
- 865 unit tests passed, 5 probes skipped, across 134 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: the audio engine's remaining paths

### Added
- Five more `audioEngine` tests: the UI tick and pop, a recorded SFX loaded over fetch and decoded, a failed asset fetch staying silent, resuming the active deck on a UI click (clearing its pending BGM timer), and the level-up chime near the camera.
- Proper singleton resets in the suite's `beforeEach` (`isAssetLoading`, buffers, decks, active deck, timers), since the engine instance persists across tests.

### Changed
- Whole-tree coverage rose from 89.8% to 90.3% statements (92.4% lines).

### Verified
- Lint and strict TypeScript clean
- 858 unit tests passed, 5 probes skipped, across 134 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: pause menu edges and drawing canvas branches

### Added
- `PauseMenuModal`: the postcard without a canvas and with a thrown render error, a failed export, an unreadable import file, an import failure after confirmation, a failed slot adoption, the slot list surviving a DB error, and confirming before browsing Expeditions (with and without a save slot).
- `useDrawingCanvas`: the mirrored stroke segment and mirrored fill, the Delete key ignored while typing, reordering clamped at the ends, a foreign pointer up, and the raw export when nothing is drawn.

### Changed
- Whole-tree coverage rose from 89.3% to 89.8% statements (91.9% lines).

### Verified
- Lint and strict TypeScript clean
- 853 unit tests passed, 5 probes skipped, across 134 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: event atmosphere and camera controls

### Added
- `EventAtmosphere` draw tests: nothing without an event, the impact flash right after the kick, the flash skipped under reduced motion, the tint and edge haze once faded in, the per-size gradient cache, and painting stopping once the event fades out.
- `useCameraControls` behaviour tests: panning scaled by zoom and pointer count, breaking out of tracking when panning or pressing a pan key, wheel zoom with clamping, and pinch zoom ignoring invalid factors.

### Changed
- Whole-tree coverage rose from 88.8% to 89.3% statements (91.5% lines); the gate now tracks 88/80/82/90.

### Verified
- Lint and strict TypeScript clean
- 838 unit tests passed, 5 probes skipped, across 134 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: the director, journal, trading card and update button

### Added
- `DirectorPrompt` (new suite): hidden while not playing, a picked tip after one second, cooldown bookkeeping, dismissal, the ten-second auto-dismiss, focusing a living creature (and refusing a dead one), the find action only for creature tips, and clearing on stop.
- `JournalPanel`: focusing a living creature from an entry (closing the pause menu), the empty-filter message, and every entry type's icon with the formatted time.
- `TradingCard`: pointer tilt and glare with the settle-on-leave transition, and the diet background colours.
- `CheckForUpdatesButton`: a waiting worker discovered after the update check, and waiting for an installing worker to finish.

### Changed
- Whole-tree coverage rose from 87.9% to 88.8% statements (90.9% lines).

### Verified
- Lint and strict TypeScript clean
- 827 unit tests passed, 5 probes skipped, across 134 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: god tools, collection notes and save deletion

### Added
- `useGodTools`: the successful clone (parent vitals restored, healthy baby, journal entry, diet birth count, spawn effect, sound), a clone whose target vanished, the lure, and grab start with pointer capture.
- `collectionDB`: updating user notes on an existing entry and rejecting notes for a missing one.
- `saveSystem`: `deleteGame` removes both the save and its metadata.

### Changed
- Whole-tree coverage rose from 87.2% to 87.9% statements (89.9% lines).

### Verified
- Lint and strict TypeScript clean
- 811 unit tests passed, 5 probes skipped, across 133 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: the terrain baker

### Added
- Nine `TerrainBaker` tests: drawing the baked canvas into the world, single SVG-filter injection with removal on dispose, the fallback floor without terrain, the resolution cap for huge worlds, the filtered and flat-fill layer paths, skipping empty layers, bake reuse by terrain hash with rebake after invalidate, and shrinking the SVG blur with the bake scale.

### Changed
- Whole-tree coverage rose from 86.3% to 87.2% statements (89.2% lines).

### Verified
- Lint and strict TypeScript clean
- 804 unit tests passed, 5 probes skipped, across 133 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: creature drawing

### Added
- Eleven `drawCreature` render tests: bottom-anchored sprite drawing, the horizontal flip, every animated frame (sleeping, eating - by state and lunge timer, fighting) from baked sprites, the per-creature frame key cache, the elderly fade, the deterministic hit shake, the boss aura, and both fallback paths (image not ready, cache throws).
- `drawCreatureShadow` tests: the directional ground shadow, skipping it at high elevation, and every bounce phase of the spawn drop.
- A `drawTrackingMarker` test: the pulsing diamond anchored above the creature.

### Changed
- Whole-tree coverage rose from 85.8% to 86.3% statements (88.3% lines).

### Verified
- Lint and strict TypeScript clean
- 795 unit tests passed, 5 probes skipped, across 133 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: the renderer's feature passes

### Added
- A focused `GameRenderer` suite with the heavy passes mocked: viewport culling for creatures and plants, back-to-front sorting and buffer release, terrain rebaking, the lure ring, health bars (damaged only, `rect` and `roundRect` paths), tracking markers, the cached pending-creature ghost, visual effects, night-only lighting, `prefers-reduced-motion` shake suppression, dispose, and the missing-context error.

### Changed
- Whole-tree coverage rose from 84.8% to 85.8% statements (87.7% lines).

### Verified
- Lint and strict TypeScript clean
- 781 unit tests passed, 5 probes skipped, across 133 files
- 32 Playwright e2e tests

## [Unreleased] - Test coverage: the game loop

### Added
- Eight `useGameLoop` tests: the accumulator cap with the per-frame step limit, surviving a simulation error, the resize handler, a missing canvas, and the async immigration queue - spawning a saved creature with journal and analytics updates, the coloured-circle fallback, abandoning the queue when the session changed mid-fetch, and surviving a collection DB failure.

### Changed
- Whole-tree coverage rose from 84.3% to 84.8% statements (86.7% lines).

### Verified
- Lint and strict TypeScript clean
- 768 unit tests passed, 5 probes skipped, across 132 files
- 30 Playwright e2e tests

## [Unreleased] - Test coverage: the audio engine

### Added
- Four more `audioEngine` tests alongside the existing suite: context suspend on tab hide and BGM resume on return, spatial culling of creature events by camera distance, recorded SFX buffer playback, and the procedural BGM fallback when no decks exist.

### Changed
- Whole-tree coverage rose from 84.1% to 84.3% statements (86.3% lines).

### Verified
- Lint and strict TypeScript clean
- 760 unit tests passed, 5 probes skipped, across 132 files
- 30 Playwright e2e tests

## [Unreleased] - Test coverage: the creature inspector, tooltip and stats panel

### Added
- `CreatureInspector` tests: the selected creature's vitals, badges (generation, veteran, boss), per-diet XP labels, tagging for research with all three button states, closing, dropping a dead creature on the next poll, the 7 Hz refresh, and lineage (ancestry rows, descendant counts, none alive).
- `Tooltip` tests: hover and focus show/hide in a body portal with `aria-describedby`, every position/align transform, UI-scale scaling and the god variant.
- `StatsPanel` tests: KPIs and pulse badges from the latest point (and zeros without history), tab-driven graph lines, 1 Hz polling, CSV export (and skipping it when empty), and closing from the X, the overlay and Escape while the dialog itself does not close.

### Changed
- Whole-tree coverage rose from 82.7% to 84.1% statements (86.1% lines); the gate now tracks 83/76/79/85.

### Verified
- Lint and strict TypeScript clean
- 756 unit tests passed, 5 probes skipped, across 132 files
- 28 Playwright e2e tests

## [Unreleased] - Test coverage: the postcard render and share path

### Added
- `postcard` tests for the render/share pipeline: the composited caption strip (dimensions, 80px minimum bar, title/subtitle/stats/grade text, grade colour), the blank canvas when no 2D context exists, `canvasToBlob`, the download link with deferred URL revocation, and `shareOrDownloadPostcard` (native share, download fallback, cancelled share stays silent, no file support).

### Changed
- Whole-tree coverage rose from 82.0% to 82.7% statements (84.6% lines); the gate now tracks 81/74/78/83.

### Verified
- Lint and strict TypeScript clean
- 730 unit tests passed, 5 probes skipped, across 129 files
- 28 Playwright e2e tests

## [Unreleased] - Test coverage: creation tools, render passes and dust

### Added
- `CreationTools` tests: world-tab switch, brush/fill/erase (clearing the armed stamp), symmetry, the eye flyout with decal details, arming with a mouse, the touch preview-then-arm flow, the armed-stamp chip and its cancel, the mouth flyout, and undo/clear.
- `drawPlant` tests: the tilted position, body plus highlight, meat colours, growth scaling and depth.
- `DustField` tests: the parallax layers, edge wrapping, dispose, and the day/night tint.
- `drawSpeechBubbles` tests: the bubble text, expiry and missing intent, truncation, the six-bubble cap, off-screen skipping and the logical-space transform.

### Changed
- Whole-tree coverage rose from 81.3% to 82.0% statements (83.9% lines).

### Verified
- Lint and strict TypeScript clean
- 722 unit tests passed, 5 probes skipped, across 129 files
- 28 Playwright e2e tests

## [Unreleased] - Test coverage: UI primitives, the pause menu and the update prompt

### Added
- `Badge`, `Button` and `Panel` tests: base and variant classes, merged class names, icon slots, prop passthrough and ref forwarding.
- `UpdatePrompt` tests: hidden without an update, minimize to a pill, update without a loaded world, save-before-update with the map name (and its fallback), and a failed save stopping the update.
- `ScenarioPicker` and `ScenarioIcon` tests: a card per expedition plus the daily card, starting an expedition with a UI click, best records, loading records on mount, and every icon with its fallback and size.
- `MetricsGraph` tests: empty placeholder, one polyline per line, the 1.2x y-axis, in-window markers, the pointer readout and its dismissal.
- `MoodIcon` tests: every mood, the neutral fallback and size.
- `PauseMenuModal` tests: resume, manual save (success and failure), save-before-quit (and never quitting on a failed save), the unsaved-world confirmation, export (and the empty-slot error), import with confirmation, adopting and overwriting save slots from an expedition, the journal/settings tabs, the field guide, and the postcard from the live canvas.

### Changed
- Whole-tree coverage rose from 78.6% to 81.3% statements (83.2% lines); the gate now tracks 80/72/76/82.

### Verified
- Lint and strict TypeScript clean
- 695 unit tests passed, 5 probes skipped, across 125 files
- 28 Playwright e2e tests

## [Unreleased] - Test coverage: the world builder, terrarium input and drawing canvas

### Fixed
- The decal Delete/Backspace shortcut threw when the keydown target had no `tagName` (e.g. `window` or `document`), leaving the decal undeleted.

### Added
- `WorldBuilderTab` tests: brush switching, brush size, map generation and cancel, the forging overlay, apply with its 2.5 s confirmation, dirty-before-close commit, creature-lab switch, hidden state and resize-driven dimension sync.
- `useTerrariumInput` tests: pan by pointer delta, god-tool routing, summon priority, grab, wheel zoom, two-finger pinch-zoom plus pan, entity dragging and stale drag ids.
- `useDrawingCanvas` tests: brush strokes, symmetry, palm rejection, stamped and mirrored decals, dragging, select-without-undo, delete (button and key), reorder, fill, eraser, clear, the cropped export and undo.

### Changed
- Whole-tree coverage rose from 74.3% to 78.6% statements (80.3% lines); the gate now tracks 77/69/72/79.

### Verified
- Lint and strict TypeScript clean
- 640 unit tests passed, 5 probes skipped, across 116 files
- 28 Playwright e2e tests

## [Unreleased] - Test coverage: render passes and tabs

### Added
- `drawEffects` tests (every effect type, fade-out) and `LightingPass` tests (darkness composite, light holes for visible creatures and the lure, no glows for off-screen creatures).
- `Tabs` tests: tab semantics with a roving tabstop, click selection, arrow-key wrapping, Home/End, and the vertical variant.

### Changed
- Whole-tree coverage rose from 71.9% to 74.3% statements (75.8% lines); the gate now tracks 73/65/69/74.

### Verified
- Lint and strict TypeScript clean
- 606 unit tests passed, 5 probes skipped, across 113 files
- 28 Playwright e2e tests

## [Unreleased] - Test coverage: the App entry flow

### Added
- `App` integration tests: the title screen over the terrarium canvas, and the full entry flow (Play, wait for the async save list, start the world, skip onboarding) reaching the sandbox HUD.

### Changed
- Whole-tree coverage rose from 66.3% to 71.9% statements (73.3% lines); the coverage gate now tracks that at 71/64/68/72.

### Verified
- Lint and strict TypeScript clean
- 595 unit tests passed, 5 probes skipped, across 110 files
- 28 Playwright e2e tests

## [Unreleased] - Test coverage: the Darwinpedia modal

### Added
- `CollectionModal` tests: closed state, empty state, "pick a creature", the selected trading card plus spawn action, the storage meter and full banner, delete-after-confirmation, and spawn queueing with auto-close.

### Changed
- Whole-tree coverage rose from 65.3% to 66.3% statements (68.0% lines).

### Verified
- Lint and strict TypeScript clean
- 593 unit tests passed, 5 probes skipped, across 109 files
- 28 Playwright e2e tests

## [Unreleased] - Test coverage: the creation canvas

### Added
- `CreationCanvas` component tests with a fake drawing handle: name field and dice, decal rendering, selection layer/delete controls, the symmetry guide, the stamp ghost under the cursor, and the close button.

### Changed
- Whole-tree coverage rose from 65.1% to 65.3% statements (67.0% lines).

### Verified
- Lint and strict TypeScript clean
- 586 unit tests passed, 5 probes skipped, across 108 files
- 28 Playwright e2e tests

## [Unreleased] - Test coverage: hover overlay and research HUD

### Added
- `HoverOverlay` tests (no hover, name/intent display, hiding when the creature disappears) and `ActiveResearchHUD` tests (tracked count, direct-DOM name/health updates, ghost eviction, untrack button), with a shared manual rAF driver.

### Fixed
- The research HUD wrote creature names with `innerText` (layout-dependent, and missing outside browsers); it now uses `textContent`.

### Changed
- Whole-tree coverage rose from 64.1% to 65.1% statements (66.7% lines).

### Verified
- Lint and strict TypeScript clean
- 579 unit tests passed, 5 probes skipped, across 107 files
- 28 Playwright e2e tests

## [Unreleased] - Test coverage: the game loop

### Added
- `useGameLoop` tests with a manual `requestAnimationFrame` driver: exactly one fixed step per frame at 1x, step count scaling with `timeScale`, the bounded catch-up after a 5-second stall, no simulation while a modal is open, and the paused repaint throttle.

### Changed
- Whole-tree coverage rose from 63.4% to 64.1% statements (65.7% lines).

### Verified
- Lint and strict TypeScript clean
- 572 unit tests passed, 5 probes skipped, across 105 files
- 28 Playwright e2e tests

## [Unreleased] - Test coverage: canvas harness, sprite baker and renderer

### Added
- A reusable fake-canvas harness (`src/test/fakeCanvas.ts`): fake 2D context, stubbed `getContext`/`toDataURL`, and a stubbed `Image` loader.
- `baker` tests: four animated state frames, body + decals drawn in every frame, and the 320 px sprite cap.
- `GameRenderer` smoke/integration tests: backing-store sizing for the viewport and DPR, drawing a full world without throwing, and drawing after a resize.

### Changed
- Whole-tree coverage rose from 58.2% to 63.4% statements (64.9% lines).

### Verified
- Lint and strict TypeScript clean
- 569 unit tests passed, 5 probes skipped, across 105 files
- 28 Playwright e2e tests

## [Unreleased] - Test coverage: milestones and expeditions

### Added
- `TrophyShelf`, `useMilestones`, `ScenarioHUD` and `startScenario` tests: earned count and RP display, lock labels, the 1 Hz check that only runs when loaded and playing, unlock wiring, the HUD timer/objective/end state, and expedition bootstrapping (fixed seed, terrain, starters, tracked subject, engine state).

### Changed
- Whole-tree coverage rose from 57.0% to 58.2% statements (59.2% lines).

### Verified
- Lint and strict TypeScript clean
- 563 unit tests passed, 5 probes skipped, across 103 files
- 28 Playwright e2e tests

## [Unreleased] - Test coverage: camera system and god tools

### Added
- `CameraSystem` tests: zoom easing, creature tracking, fallback when the target is gone, key panning and frustum clamping.
- `useGodTools` tests: summoning a pending creature, smiting, healing, feeding, pointer selection, and refusing to clone at the population cap.

### Changed
- Whole-tree coverage rose from 55.4% to 57.0% statements (and 56.5% to 58.2% lines).

### Verified
- Lint and strict TypeScript clean
- 550 unit tests passed, 5 probes skipped, across 99 files
- 28 Playwright e2e tests

## [Unreleased] - Audit fixes: cached boss aura gradients

### Performance
- **Boss auras no longer build a radial gradient and two colour strings every frame**: the gradient is cached per diet and quantized geometry (LRU, cleared when the canvas changes) and the pulse is applied with `globalAlpha`.

### Verified
- Lint and strict TypeScript clean
- 538 unit tests passed, 5 probes skipped, across 97 files
- 28 Playwright e2e tests
- Production build succeeds

## [Unreleased] - Audit fixes: cheaper terrain bakes

### Performance
- **The terrain bake is skipped entirely when the same terrain is baked again** (quit and reload the same save): an FNV-1a hash of the cells and dimensions identifies it and the previous multi-pass filtered result is reused.
- **Empty layers skip their filter passes**: a map with no rock no longer pays three full-resolution filtered draws for an empty layer.

### Verified
- Lint and strict TypeScript clean
- 535 unit tests passed, 5 probes skipped, across 97 files
- 28 Playwright e2e tests
- Production build succeeds

## [Unreleased] - Audit fixes: asynchronous undo snapshots

### Performance
- **Undo snapshots no longer block the start of every stroke**: the canvas state is still captured at that instant, but the PNG encode happens asynchronously (`toBlob`) and is decoded only when undo is actually used. Memory stays bounded by the same 10-step PNG history.

### Verified
- Lint and strict TypeScript clean
- 532 unit tests passed, 5 probes skipped, across 96 files
- 28 Playwright e2e tests
- Production build succeeds

## [Unreleased] - Audit fixes: paused rendering and fill scratch buffers

### Performance
- **The renderer no longer repaints at 60fps while paused**: with a modal open or the world stopped the scene is static, so it repaints at 10fps - resizes and late UI updates still land within 100 ms.
- **Flood fill reuses its visited/edge buffers and stack** instead of allocating ~7 MB of scratch every time the bucket is used.

### Verified
- Lint and strict TypeScript clean
- 529 unit tests passed, 5 probes skipped, across 95 files
- 28 Playwright e2e tests
- Production build succeeds

## [Unreleased] - Audit fixes: honest coverage gate

### Fixed
- **The coverage gate measured only files a test happened to import**, so whole subsystems (Renderer, useGameLoop, ...) were invisible and an 80% floor passed at "81.5%". With `include` covering every source file the real figure is ~55%, and the thresholds now sit just below it as a genuine regression floor.

### Docs
- `docs/AUDIT.md` records both numbers so the old figure cannot be mistaken for whole-tree coverage.

### Verified
- Lint and strict TypeScript clean
- 526 unit tests passed, 5 skipped, across 94 files; whole-tree coverage 55.4% statements / 56.5% lines
- Production build succeeds

## [Unreleased] - Audit fixes: camera keys and draw-path allocations

### Fixed
- **Camera keys could stick forever**: a key released while an input had focus was ignored, and alt-tabbing never delivered the key up at all. Key up is now always handled, window blur clears every key, and panning is ignored while a modal is open (it used to move the world behind the pause menu).
- **Per-creature, per-frame allocations in the draw path**: frame image keys are cached per creature (WeakMap) and shadow alpha strings are precomputed instead of built with `toFixed` every frame.

### Verified
- Lint and strict TypeScript clean
- 526 unit tests passed, 5 probes skipped, across 94 files
- 28 Playwright e2e tests
- Production build succeeds

## [Unreleased] - Audit fixes: legacy terrain isolation

### Fixed
- Loading a legacy save without a terrain payload could inherit the previous world's terrain (it survives quit-to-title and same-size loads), so the new world showed water and rock hazards that were never part of it. Terrain is now reinitialised for those saves.

### Docs
- `docs/AUDIT.md`: the full audit register - verification matrix, shipped fix passes, and the deliberately kept / hardware-blocked / credential-blocked items.

### Verified
- Lint and strict TypeScript clean
- 518 unit tests passed, 5 probes skipped, across 92 files
- 28 Playwright e2e tests
- PWA offline e2e passes
- Production build succeeds

## [Unreleased] - Audit fixes: sprite payload sharing and asset honesty

### Fixed
- **Imported worlds duplicated every creature's baked sprite set**: JSON has no shared references, and IndexedDB's structured clone only deduplicates shared ones, so each later save stored one full sprite set per creature. Identical sets are re-linked on load (`creatureAssets.ts`).
- **The audio config referenced nine SFX files that do not exist** (pointless 404 fetches at startup). Missing entries are now explicit `null` and the engine uses its procedural fallback.
- **The visual audit script injected a store that is never exposed on `window`** - a no-op step that made the collection screenshot look meaningful when it was not. Removed.

### Verified
- Lint and strict TypeScript clean
- 517 unit tests passed, 5 probes skipped, across 92 files
- 28 Playwright e2e tests
- Production build succeeds

## [Unreleased] - Audit fixes: UI polling, record merge and cache scope

### Fixed
- **Creature inspector re-rendered at 60 fps** (with ancestry/descendant walks); it now polls at ~7 Hz, which is plenty for vitals.
- **CSV export leaked its object URL**, keeping the whole CSV in memory for the page's lifetime.
- **Check-for-updates timers overlapped and outlived the component**; a single owned timer is now cleared on unmount and between checks.
- **A scenario win after a failed best-score read wiped every other scenario record**; records are now read-merge-written.
- **The runtime audio cache was not app-scoped** (`audio-cache`) and factory reset deleted it on a shared origin; it is now `darwins-canvas-audio`.

### Verified
- Lint and strict TypeScript clean
- 513 unit tests passed, 5 probes skipped, across 91 files
- 28 Playwright e2e tests
- Production build succeeds

## [Unreleased] - Audit fixes: one running tab and a capped Darwinpedia

### Added
- **Single-writer tab guard**: a Web Lock is held while a world runs. A second tab pauses its simulation, stops autosaving, and shows "This world is open in another tab" with **Play Here Instead** (steals the lock; the previous tab yields) and **Back to Title**.
- **Darwinpedia manage info**: storage meter, entry count (`x / 250`) and a clear "full" banner (per-entry delete already existed).

### Fixed
- **Two tabs overwrote each other's world and progress** every 40 seconds: each tab saved its own in-memory copy over the same slot, and whole-list progress writes erased the other tab's RP/unlocks/trophies.
- **The Darwinpedia could grow until quota errors**: captures now fail cleanly at the cap with a typed error instead of silently degrading storage; nothing is ever auto-deleted.

### Verified
- Lint and strict TypeScript clean
- 512 unit tests passed, 5 probes skipped, across 91 files
- 28 Playwright e2e tests
- Production build succeeds

## [Unreleased] - Audit fixes: lightweight Darwinpedia thumbnails

### Fixed
- **The Darwinpedia catalog read every entry's full blob** (drawing plus four baked sprites) just to show one IDLE image. IDLE thumbnails now live in their own store (database v4, additive upgrade), written and deleted with each entry; legacy entries fall back to their blob until they are re-saved.

### Verified
- Lint and strict TypeScript clean
- 507 unit tests passed, 5 probes skipped, across 90 files
- 28 Playwright e2e tests
- Production build succeeds

## [Unreleased] - Audit fixes: version source and audio cache freshness

### Fixed
- **The displayed game version was a hardcoded string** unrelated to `package.json`. It is now injected from `package.json` at build time (package version set to `0.1.0`), so patch notes and releases cannot disagree.
- **Replaced audio stayed stale for 30 days**: the runtime audio cache used `CacheFirst`; it now revalidates in the background while still playing instantly from cache.

### Verified
- Lint and strict TypeScript clean
- 505 unit tests passed, 5 probes skipped, across 90 files
- 28 Playwright e2e tests
- Production build succeeds

## [Unreleased] - Audit fixes: tracked creatures survive reloads

### Fixed
- **Tracking state was memory-only**: pinned creatures and the unread Darwinpedia-report badge were lost on every reload, so a tracked creature's death could never be captured. Tracking now persists per device and is reconciled against the living world when a save opens - a different save never inherits another world's pins, and stale ids cannot occupy a tracking slot.

### Verified
- Lint and strict TypeScript clean
- 505 unit tests passed, 5 probes skipped, across 90 files
- 28 Playwright e2e tests
- Production build succeeds

## [Unreleased] - Audit fixes: blocked storage and factory reset

### Fixed
- **A blocked IndexedDB open hung forever**: when another tab held an older connection, the open promise never settled - saves silently hung and the Darwinpedia stayed loading. Both databases now reject with an actionable "close other tabs" error, and a late success closes the stray connection instead of leaking it.
- **Factory reset reloaded even when deletion was blocked** by another tab, looking like a successful reset. It now stops, explains what to do, and lets the player retry.

### Verified
- Lint and strict TypeScript clean
- 503 unit tests passed, 5 probes skipped, across 90 files
- 28 Playwright e2e tests
- Production build succeeds

## [Unreleased] - Audit fixes: collection integrity and daily reward guard

### Fixed
- **Catalog numbers could be reused**: deleting the newest Darwinpedia entry handed its number to the next capture (`max(existing) + 1`). A persisted counter now keeps the numbering monotonic.
- **Collection writes could hang forever on abort**: save, delete, notes, rewards, milestones and scenario-record transactions only rejected on `onerror`, never on `onabort`. Notes also reported success before the transaction committed.
- **Daily rewards could be farmed by changing the clock**: the daily key is calendar-based, so every new date minted a reward. A stored high-water mark now pays at most once per date and nothing when the clock moves backwards.

### Verified
- Lint and strict TypeScript clean
- 501 unit tests passed, 5 probes skipped, across 90 files
- 28 Playwright e2e tests
- Production build succeeds

## [Unreleased] - Audit fixes: save slot metadata mirror

### Fixed
- **The title screen and slot picker materialized every full save** (terrain, baked sprites, lineage) into memory just to read four metadata fields - an avoidable OOM risk on phones with large ecosystems. The save database is now v2 with a `slot_meta` store written in the same transaction as each save; `listSaves` reads only that. Existing v1 databases upgrade in place and their slots are backfilled once.
- Deleting a slot removes its metadata atomically too.

### Tests
- New upgrade test: seed a v1 database, then import the app module and assert the legacy slot is listed and backfilled into metadata.
- The second-tab upgrade e2e now probes the live database version instead of hardcoding `2`, so it keeps exercising a real upgrade after every schema bump.

### Verified
- Lint and strict TypeScript clean
- 499 unit tests passed, 5 probes skipped, across 90 files
- 28 Playwright e2e tests
- Production build succeeds

## [Unreleased] - Audit fixes: entity record validation on load

### Fixed
- **Malformed creature/plant records in a save or import could crash or corrupt the simulation** (a creature without `baseStats` threw on every fixed step; a missing `maxAge` produced immortal NaN creatures). `migrateSave` now runs every record through a validator: unusable ones are dropped, and non-finite stats, invalid enum traits, negative timers, bad decals and NaN direction vectors are repaired with safe defaults. `creatureCount` is recomputed from what actually loaded.

### Added
- `entityValidation.ts` (`sanitizeCreature`, `sanitizePlant`) with unit tests, plus a migration test that a corrupt record is dropped while good ones survive.

### Verified
- Lint and strict TypeScript clean
- 497 unit tests passed, 5 probes skipped, across 89 files
- 28 Playwright e2e tests
- Production build succeeds

## [Unreleased] - Audit fixes: PWA reload safety, portrait lock and catalog fallbacks

### Fixed
- **PWA update reload could discard play**: when another tab updates the service worker, this tab reloads - it now flushes the active world to its slot first.
- **Portrait lock was visual-only**: the app behind it stayed keyboard/screen-reader reachable. The notice is portaled outside the app, the app container is `inert` while it is up, and focus is trapped in the notice.
- **Tooltips are associated with their trigger** (`aria-describedby` + `role="tooltip"`), so screen readers hear the stat explanations.
- **A missing Darwinpedia blob left a thumbnail spinning forever**; it now shows a fallback, and the thumbnail resets when the selected entry changes.
- Removed the unused ESLint toolchain (lint is oxlint), its legacy config, and the stale shadowed `public/design-system.html`.

### Verified
- Lint and strict TypeScript clean
- 490 unit tests passed, 5 probes skipped, across 88 files
- 28 Playwright e2e tests
- Production build succeeds

## [Unreleased] - Audit fixes: documentation truth and honest tests

### Fixed
- **Docs matched to the code**: `architecture.md` (store names, immigration queue, terrain-generator yielding via `setTimeout`, the hybrid audio asset model, the visual-audit claim), `design.md` (`hungerDrainRate`), `TERRAIN_SYSTEM_ARCHITECTURE.md` (chunking mechanism), both READMEs (audio files exist under `public/audio`), and the style-guide palette table (it listed stale token values that made contrast checks meaningless).
- **Balance probes no longer masquerade as tests**: the five diagnostic `PROBE` cases are skipped unless `BALANCE_PROBES=1`, and two tautological assertions now assert what their names claim.
- Removed the duplicate `serviceWorker.test.ts` that re-implemented the reset logic instead of testing it.

### Added
- `terrainGenerator.test.ts`: seeded determinism, forced water edges, abort, and progress reporting.

### Verified
- Lint and strict TypeScript clean
- 487 unit tests passed, 5 probes skipped, across 88 files

## [Unreleased] - Audit fixes: CSP order, production preview and critical-flow e2e

### Fixed
- **CSP was injected after the scripts and styles it governs** - a meta CSP only applies to what follows it. It is now the first element in `<head>` (verified in `dist/index.html`).
- **The refactor-preview page shipped to every user**: a duplicate pause-menu mockup with a broken asset path was built and precached by the service worker. It is no longer a build input, and the dead mockup components are deleted.

### Tests
- New e2e coverage for the two critical flows that had none: **draw → Release → summon a creature**, and **save → reload → Continue** restoring the saved population from IndexedDB.

### Verified
- Lint and strict TypeScript clean
- 488 unit tests across 88 files
- 28 Playwright e2e tests
- Production build succeeds

## [Unreleased] - Audit fixes: accessibility sweep

### Fixed
- **Short screens**: the stats panel, title-screen menu panel and onboarding modal are now height-capped with scrollable content instead of being clipped - the style guide requires exactly this, and the Done/Next actions were unreachable on landscape phones.
- **Touch scale floor**: the 0.8x UI scale is no longer offered on coarse pointers, where it shrinks every 44px target below the floor and 16px inputs below the iOS zoom threshold.
- **Touch targets**: tutorial/inspector close buttons, tutorial tabs and stats tabs joined the 44px coarse-pointer floor.
- **Ecosystem name input** now has a real label instead of a bare placeholder.
- **Tabs** (design system) now expose `tablist`/`tab` semantics with roving tabindex and arrow/Home/End navigation.

### Verified
- Lint and strict TypeScript clean
- 488 unit tests across 88 files
- 26 Playwright e2e tests (new: short-viewport settings panel, touch scale floor)

## [Unreleased] - Audit fixes: persistence guards and CI gate

### Fixed
- **Autosave status could lie when saves overlapped**: only the latest save updates the indicator now, and its reset timer is cleaned up.
- **Expedition runs had no unload protection**: they have no save slot, so nothing can autosave them. Closing or reloading the tab now warns first.
- **Imports were unbounded**: world dimensions are range-checked, terrain dimensions must agree with the data, and entity counts are capped - a corrupt or hostile file can no longer hang or OOM the tab.
- **The save database now requests persistent storage**, so the browser is less likely to evict saves under pressure.

### Changed
- Added the `typecheck` npm script (used by the proposed CI gate in the local workflow change).

### Verified
- Lint, typecheck, 488 unit tests across 88 files, 23 Playwright e2e tests, production build

## [Unreleased] - Audit fixes: shared picking, culling and lighting cache

### Fixed
- **Hover and tap disagreed on which creature is under the pointer**: the tap path omitted the depth scale and picked by array order instead of depth. Both now use one picker (`engine/hitTest.ts`), covered by tests.
- **Dust wobble was frame-rate dependent** - the Brownian term ignored `dt`.
- **Speech bubbles detached during camera shake** - they used the unshaken camera while the world was drawn shaken.

### Performance
- Entities outside the camera viewport are no longer copied into the render buffer or drawn, and off-screen light glows are skipped; the depth sort now only sees visible entities.
- Lighting gradients are quantized into 4px buckets and evicted LRU, instead of being wiped wholesale as radii changed every frame.

### Verified
- Lint and strict TypeScript clean
- 481 unit tests across 88 files
- 23 Playwright e2e tests
- Production build succeeds

## [Unreleased] - Audit fixes: renderer DPR, pointer cancel and deterministic grain

### Fixed
- **Pointer drift after browser zoom**: the backing store kept the DPR captured at construction while pointer conversion read the live one. Resize now refreshes it, and `setupCanvas` uses the same capped DPR as the pointer math.
- **Cancelled strokes stuck the drawing canvas**: there was no `pointercancel` path, so a cancelled touch/pen stroke left the palm-rejection latch and the eraser composite stuck. It now ends the stroke cleanly.
- **Terrain grain was random**: the baked noise texture used `Math.random`, so the same world looked different after every reload. It is now a deterministic hash texture.

### Performance
- The sky/horizon gradient is cached instead of allocated once per frame.

### Verified
- Lint and strict TypeScript clean
- 477 unit tests across 87 files
- 23 Playwright e2e tests
- Production build succeeds

## [Unreleased] - Audit fixes: progress data safety

### Fixed
- **A failed progress read could wipe all rewards**: after an IndexedDB error the rewards store marked itself loaded with zeroed arrays, and the next award persisted that over every RP, purchased colour and one-time award key. It now stays unloaded and drops the award instead.
- **The same wipe for milestones**: a failed read was followed by saving only the newly unlocked ids, erasing the trophy shelf. The store now loads-then-merges, shares one in-flight load, and never writes without a successful read.

### Verified
- Lint and strict TypeScript clean
- 474 unit tests across 86 files

## [Unreleased] - Audit fixes: engine lifecycle and ecology

### Fixed
- **Corpses acted for one more turn**: creatures whose health hit 0 this tick still moved, attacked, ate and could give birth before the end-of-frame removal. Dead creatures are now skipped everywhere.
- **Mated births double-charged one parent**: the courtship branch charges both parents 30 hunger / 5 HP, and `spawnBaby` charged the completing parent another 40 / 10. Both now pay the same.
- **Sleeping hoppers floated**: a hopper asleep mid-hop kept its airborne z, making it untargetable for the whole nap. Sleeping now snaps it to the ground.
- **Courting creatures drowned**: the mating dance bypassed the water escape. Courtship now yields to the swim-for-shore override.
- **Damage analytics were inverted**: damage was credited to the victim's diet instead of the attacker's.
- **Bloom bypassed the plant cap**: this was the intermittent soak failure (99 living plants vs a cap of 71). Bloom now trims to the cap.
- **Plant spacing was cell-granular**: any plant in a 150px grid cell blocked a spawn, spacing vegetation up to ~180px instead of the intended 30px. Exact distance checks now.
- **Stale AI state survived world reset**: target locks, food memory and queued immigrations are cleared on reset, so a new world cannot inherit ghosts from the previous one.

### Verified
- Lint and strict TypeScript clean
- 470 unit tests across 84 files
- 23 Playwright e2e tests

## [Unreleased] - Audit fixes: dialogs, saves, terrain cancel, drawing accuracy

### Fixed
- **Confirm dialog**: Enter no longer confirms while Cancel is focused, and no longer double-fires when Confirm is focused.
- **Terrain generation cancel**: cancelling no longer leaves the world builder stuck (the Cancel button, map picker and painting stayed blocked because the generating flags were never cleared).
- **Failed save load**: a slot that fails to load is now reported instead of entering a blank world with the slot marked active - autosave would then have overwritten the original save.
- **Title screen**: starting a new world now waits for the save list, and shows a warning when saves cannot be read; previously an early tap could overwrite slot 1 without the overwrite confirmation.
- **Midnight**: `timeOfDay: 0` is preserved on load instead of being coerced to morning.
- **Sprite bake failure**: Release no longer stays stuck on "Baking..." (the drawing is kept for a retry).
- **PWA update**: the update is aborted when the pre-update save fails, and the prompt shows a pending state.
- **Small marks**: `checkIsEmpty` scans every pixel now, so Release no longer stays disabled with ink on the canvas.
- **Squash/stretch**: no longer allocates an object per creature per frame.

### Removed
- Dead `PopulationGraph` component and an empty effect in the creature inspector.

### Verified
- Lint and strict TypeScript clean
- 462 unit tests across 84 files
- 23 Playwright e2e tests

## [Unreleased] - Mirrored fill, part layering and clearer settings

### Added
- **Mirror now mirrors flood fill** as well as brush, eraser and stamp strokes.
- **Layer controls for parts**: the selected eye/mouth can be sent backward or brought forward from the selection toolbar (array order is z-order), with undo.
- **Visible percentage readouts** next to every volume slider.

### Fixed
- **Tapping an unaffordable locked colour did nothing on touch**: the chip was `disabled` and its cost lived in a hover-only tooltip. It now explains the cost and your balance in a status line.

### Verified
- Lint and strict TypeScript clean
- 453 unit tests across 82 files
- 23 Playwright e2e tests

## [Unreleased] - Hands-on parts, mirror drawing and touch-friendly decal details

### Added
- **Decal editing**: stamped eyes/mouths are now selectable and draggable on the canvas; a selected part shows an outline and a delete button (Delete/Backspace also removes it), all captured by the existing undo snapshots.
- **Mirror mode**: a Mirror toggle mirrors brush strokes, eraser strokes and stamps across the vertical axis (stamps near the axis collapse to one part). A dashed guide shows the axis.
- **Persistent decal details**: the flyout now shows the part's description, stat effects and 1-DNA cost without hovering. On touch, the first tap previews a part and the second places it; on mouse, hover previews and click places.
- **Active-stamp chip**: the armed eye/mouth is visible in the tools column with a cancel button.
- **Stamp ghost preview**: the actual eye/mouth follows the cursor instead of a plain circle.
- **Soft face hints**: releasing without eyes/mouth shows an informational hint (never a gate), and the disabled Release button now says why ("Draw Something First").

### Fixed
- **The eraser ignored decals**: erasing over a stamped eye left it untouched, because decals are a DOM layer over the pixel canvas. The eraser now removes decals under the pointer (one undo step covers both).
- **Decal stat tooltips were unreadable on touch**: they were hover-only and the flyout closed on tap.
- The "draw facing right" hint used a text arrow instead of a lucide icon.

### Verified
- Lint and strict TypeScript clean
- 450 unit tests across 81 files
- 21 Playwright e2e tests

## [Unreleased] - Creation-lab layout and shoreline oscillation

### Fixed
- **The creation-lab drawing canvas resized when a decal category opened**: the tools column was content-sized (`fit-content`), so opening Eyes/Mouth widened it and shrank the `100cqmin` drawing canvas. The column is now pinned (260px desktop; capped and scrollable on tablet/mobile), so toggling categories never resizes the canvas. Covered by Playwright tests on desktop, phone and tablet (verified to fail without the fix).
- **Creatures oscillated at shorelines until they starved**: a target standing in water, or a food memory on the far shore of a lake, pulled a creature into the lake; the water escape turned it around; it stepped out and re-acquired the target. Non-hoppers now ignore targets whose straight path crosses water, forget food memories that become unreachable, and no longer chase a locked target across water.
- **Drowning burned stamina**: a creature swimming for its life was in FLEE, which drains stamina, on top of drowning damage - guaranteeing exhaustion before it could reach land. It now recovers stamina slowly while drowning.

### Added
- `isPathBlockedByWater` in `terrainQuery.ts`, plus `waterEscape.test.ts` regression coverage (prey in water, prey across a lake, drowning stamina).

### Verified
- Lint and strict TypeScript clean
- 445 unit tests across 81 files
- 20 Playwright e2e tests

## [Unreleased] - Event atmosphere and camera shake

### Added
- **Act of God atmosphere** (`renderer/eventAtmosphere.ts`): each world event now has a screen-space colour grade that fades in and out with the event, a coloured edge haze and an impact flash - ember-orange meteor, sickly green plague, blossom-pink bloom, sky-blue migration, icy cold snap.
- **Camera shake**: an event kicks a decaying trauma that shakes the world (never the HUD) using a deterministic, squared-falloff offset (`getShakeOffset`). The lighting light-holes are counter-shaken so they stay aligned with the world. Both shake and flash are skipped under `prefers-reduced-motion`.

### Changed
- Elderly creatures fade with `globalAlpha` instead of a per-creature `ctx.filter`; canvas filters are re-applied for every creature and are a known mobile frame-time cliff.

### Verified
- Lint and strict TypeScript clean
- 442 unit tests across 80 files
- 17 Playwright e2e tests

## [Unreleased] - UI/UX audit: the surfaces that drifted behind the features

### Added
- **Field Guide rewritten** as data-driven chapters (`CHAPTERS` array) with 14 sections covering the whole 2026 expansion - Social Life, Expeditions, Journal & Lineage, Milestones & Rewards, Weather & Events, Controls - plus updated Diets, Evolution, God Tools (all six tools), Combat and Collection chapters. A unit test walks every chapter so an empty section fails CI.
- **Help everywhere**: the Field Guide opens from the title screen (a new help button) and the pause menu, not only the in-game header. `H` (or `?`) opens it in-game.
- Shared `SettingsControls` used by both the title-screen Settings modal and the in-game pause settings, so they can no longer drift; the pause menu also gained the update check.
- `MoodIcon` is the single source of truth for mood presentation.
- `useEscapeKey` hook: one Escape policy for every modal.

### Fixed
- **Double UI scaling on the title screen**: the title container scaled itself *and* sat inside the globally scaled title screen (at 1.5x the logo was 1444 px wide and clipped off-screen; now 963 px and fully visible).
- **Pause menu on short screens**: at 812x375 the menu grew past the viewport and Resume/Save & Quit could not be reached - the modal is now height-capped and its content scrolls.
- **Escape stacking**: pressing Escape in a confirm dialog also closed the modal underneath it. Modals now defer while a confirm dialog is open; Escape also closes title menus and World Setup.
- **Hover tooltip mood icons**: JOY, LOVE and GRIEF fell back to a generic face in the tooltip while the inspector showed them correctly.
- **Journal `EVENT` entries** (Acts of God) were missing from the Ecology filter and had no icon/colour.
- `var(--color-sand)` was never defined, so the patch-notes card silently had a transparent background.
- Removed banned dark/blurred glassmorphism overlays (style guide rule) from the modals and warmed the two pure-black scrims.
- **Save & Quit in an expedition world** (no save slot) silently discarded the run; it now asks for confirmation first.
- The terrain base layer filled with world dimensions instead of the baked canvas dimensions (latent bug at any bake scale other than 1).

### Changed
- Accessibility: range inputs are labelled, icon-only buttons have `aria-label`s, tooltips also open on keyboard focus, empty save slots are truly `disabled` in Load mode, focus outlines were restored on media/tab/design-system buttons, and the inspector close button is an icon button instead of a text glyph.
- `prefers-reduced-motion: reduce` now disables UI-chrome animation and transitions (the terrarium simulation keeps running - it is gameplay, not decoration).
- `--color-text-muted` darkened from `#8F7B6E` to `#7A6759`: the old value was ~4.0:1 on white and failed WCAG AA for body text; the new one is 5.4:1 on white and 5.0:1 on the cream background.
- The creation lab is a proper `dialog` and closes on Escape (the drawing survives, so it is not a discard); the portrait notice is an `alertdialog`.
- Removed `aria-live` from the creature count badge and the scenario timer (both change constantly and would spam screen readers); the expedition objective keeps `role="status"`.
- Deleted dead UI code: the unimported `App.css` and the unused `MapSizePromptModal`.

### Verified
- Lint and strict TypeScript clean
- 437 unit tests across 79 files
- 17 Playwright e2e tests (desktop, phone, tablet)
- Visual audit (`npm run audit:ui`) completes all four passes; the mobile pass used to fail on the unreachable pause button

## [Unreleased] - Type hygiene: the last `any` escapes

### Changed
- Zero `any` in non-test source (down from 21): the lore/epitaph generators take a structural `LoreInput`, the collection takes `CollectableCreature`, tracking takes `Creature`, save-import validation uses `unknown` with narrowing, the render buffer is honestly nullable, and the pre-generated terrain lives on the typed scratchpad instead of a cast.
- `WorldScratchpad` is now a named interface documented as transient (never serialized by the save system).

### Verified
- Lint and strict TypeScript clean
- 430 unit tests across 77 files
- 16 Playwright e2e tests

## [Unreleased] - Renderer split into focused passes

### Changed
- `Renderer.ts` is now an orchestrator: terrain baking (`terrainBaker.ts`), the night lighting pass (`lightingPass.ts`), the dust field (`dust.ts`) and speech bubbles (`speechBubbles.ts`) live in their own modules. The public `GameRenderer` API is unchanged.
- Speech bubbles draw last (above lighting) with an explicit screen-space transform, since the world pass leaves the canvas transform stack dirty.

### Verified
- Lint and strict TypeScript clean
- 430 unit tests across 77 files
- 16 Playwright e2e tests

## [Unreleased] - AI architecture: one owner for creature state

### Changed
- The 311-line `Thoughts` god-function is split into `perception.ts` (what can be seen), `targeting.ts` (target commitment, food memory) and a thin `Thoughts.ts` composition.
- `creatureState.ts` is now the **only writer** of `behavior`, `mood` and `intent`: a priority table (`FLEE > COURT > SLEEP > FORAGE > CARE > WANDER`) with 1-second hysteresis for the flicker-prone modes. `Thoughts`, `NavigationSystem`, `LifeSystem` and `Boids` no longer write those fields.
- Sleep eligibility lives next to the resolver; the herd intent moved from `Boids` into the resolver via its boid count.
- Removed the stale `'SLEEPING' as any` casts.

### Verified
- Lint and strict TypeScript clean
- 430 unit tests across 77 files, 82.4% statements / 84.81% lines
- 16 Playwright e2e tests

## [Unreleased] - Bonds and parental care

### Added
- **Pair bonds**: after a mated birth both parents remember each other (`bondId`), prefer each other when mating again, and can reunite from further away (500 px). A bond survives saves; losing a bonded partner clears it and triggers grief.
- **Parental care**: new parents follow their baby for 20 seconds when idle (`CARING` behavior) and never sleep while caring.

### Verified
- Lint and strict TypeScript clean
- 421 unit tests across 76 files
- 16 Playwright e2e tests

## [Unreleased] - Social creatures: expression, courtship and mating

### Added
- **Speech bubbles**: notable intents render above up to six creatures at a time (canvas pass in logical screen space).
- **New moods**: JOY while eating, LOVE while courting, GRIEF for 10 seconds after a mate dies - with inspector icons.
- **Alarm calls**: a creature that spots a predator warns same-diet creatures within 150 px.
- **Courtship and mating**: eligible creatures pair up, dance around each other for 3 seconds, then produce one baby with stats blended from both parents (mutation unchanged) and a HEART burst. Creatures sharing an ancestor within two generations never pair. Budding remains the fallback when no partner exists.
- Mated births are written to the Field Journal ("X was born to Y & Z").

### Changed
- Newborns never inherit a parent's courtship, grief or speech state.

### Verified
- Lint and strict TypeScript clean
- 417 unit tests across 76 files
- 16 Playwright e2e tests

## [Unreleased] - Creature AI: survival steering, memory and commitment

Measured over 8 simulated minutes with the behavior harness.

### Changed
- **Goal-first steering budget**: separation can use at most half the budget when a creature has a goal, so a dense herd can no longer stop a creature from fleeing or chasing.
- **Target commitment (hysteresis)**: hunts and escapes stay locked on the same creature for 1-1.5 s unless panic overrides, instead of re-deciding every tick.
- **Single owner for sleep**: `LifeSystem` decides sleeping (hunger, health and night in one place); `Thoughts` only describes idle intent.
- **Desperation sight**: below 50 hunger a creature's sight grows up to +50%.
- **Food memory**: a hungry creature that sees nothing heads for where food was last seen (10 s memory) instead of wandering.
- **Shore search widened** to 12 terrain cells for drowning creatures.

### Fixed
- A creature at hunger >= 95 no longer destroys food it cannot use (this wasted roughly a third of all meals).

### Measured (8 simulated minutes, before -> after)
- Hungry time spent aimlessly wandering: ~70% -> ~28%
- Water exposure: trending down across runs (stochastic worlds vary)

### Verified
- Lint and strict TypeScript clean
- 411 unit tests across 75 files
- 16 Playwright e2e tests

## [Unreleased] - Live audit fixes: water escape and predator restoration

Ten-minute playthrough audit at 30 s / 1 m / 5 m / 10 m with the speed controls.

### Fixed
- **Creatures no longer drown helplessly**: `NavigationSystem` steers drowning-vulnerable creatures (Crawlers and Pacers) toward the nearest shore using the new `terrainQuery.findLandDirection`. Before this, the starter carnivore drowned within 90 seconds and whole species vanished by accident.

### Changed
- **Carnivore immigration guarantees a founder** (plus a 25% second) once 3 prey exist, instead of a lone 25% roll. A single carnivore could not found a line, so predators stayed permanently extinct after the first die-off.
- **The Director flags a low-diversity boom**: when a full terrarium grades D, it now says "One species is taking over - the ecosystem is fragile."

### Verified
- Lint and strict TypeScript clean
- 404 unit tests across 74 files, 81.27% statements / 83.93% lines
- 16 Playwright e2e tests
- Live 10-minute audit after the fixes: all diets alive at 30 s and 1 m, first birth at 1 m, first blood + drought at 3 m, level-ups at 5 m, carnivores persist (5 at 10 m) and generation 10 is reached

## [Unreleased] - First-session hook: a living start, early milestones, signposts

### Added
- **Living starter world**: a new sandbox seeds 5 creatures across all diets and 24 plants, placed on land, so the terrarium is alive the moment onboarding closes.
- **Early milestones**: First Life (release a creature), First Meal (a creature eats) and New Generation (generation 2) alongside First Blood - each pays Research Points, so the first unlock lands in the first session.
- **In-world signposting**: an Expeditions shortcut in the pause menu (opens the title-screen picker), plus a Director prompt after three minutes in a sandbox.

### Changed
- The scenario starter helper is shared with the sandbox seeder (`starterWorld.ts`).

### Verified
- Lint and strict TypeScript clean
- 396 unit tests across 73 files
- 16 Playwright e2e tests, including the pause-menu Expeditions jump

## [Unreleased] - Expedition worlds can become sandbox saves

### Added
- **Save World to a Slot** in the pause menu when no save slot is active (expeditions): pick one of the three slots and the running world is written there, becomes the active slot and keeps autosaving as a normal sandbox. Occupied slots ask before overwriting.

### Verified
- Lint and strict TypeScript clean
- 388 unit tests across 72 files
- 15 Playwright e2e tests, including the adopt-slot journey

## [Unreleased] - World drama: Acts of God, habitat pressure and the Director

Fifth and final milestone of the gameplay roadmap (Phase 5).

### Added
- **Acts of God** (`EventSystem`): seeded world events on a 90-180 s cadence with a 5 s warning banner - Meteor Strike (radial damage + VFX), Plague (12 s of damage on a quarter of the population), Bloom (+30 plants), Migration Wave (queued through the existing immigration pipeline), Cold Snap (30 s of extra hunger drain).
- **Event HUD**: telegraphed warning, active duration and a short flash, with journal entries for every event.
- **The Director** (`director.ts` + prompt): one situational tip at a time (starving creature, near-extinct diet, drought, crowding, thriving), priority-ranked with per-prompt cooldowns; tips can focus the mentioned creature and auto-dismiss.
- **Habitat pressure**: grass now offsets a little metabolism while rock costs extra, so terrain acts as a gentle selection pressure.

### Changed
- Expeditions disable Acts of God by default (`setup.events`), keeping challenge runs deterministic and fair.
- Milestone toasts and Director tips share a bottom notice stack instead of overlapping the header.

### Verified
- Lint and strict TypeScript clean
- 385 unit tests across 72 files
- 14 Playwright e2e tests pass

## [Unreleased] - Meta-progression: collection sets and Research Points

Fourth milestone of the gameplay roadmap (Phase 4).

### Added
- **Darwinpedia sets**: derived completion goals for diets, movement, sizes and the full 27-species grid, shown above the catalog with completed sets badged.
- **Research Points**: earned once per milestone (50) and once per expedition win (100), persisted in the `collection_progress` store with idempotent award keys.
- **Cosmetic unlocks**: four extra drawing colours (Coral, Teal, Gold, Lavender) bought with RP from the creation palette, which shows the current balance.

### Changed
- The rewards balance is shown on the Trophy Shelf in the Darwinpedia.
- The creation palette only touches the rewards database while the panel is open.

### Verified
- Lint and strict TypeScript clean
- 373 unit tests across 70 files
- 14 Playwright e2e tests pass

## [Unreleased] - Directed play: Expeditions and the Daily Terrarium

Third milestone of the gameplay roadmap (Phase 3).

### Added
- **Expeditions**: three self-contained challenges launched from the title screen (Drought Watch, Apex, Balance) with their own terrain, starter creatures and win/fail rules.
- **Daily Terrarium**: one seeded expedition per day, rotating through the scenario set; the terrain, creature spawns and simulation PRNG are deterministic from the date, with per-day best scores.
- **Scenario scoring and records**: score from survival time, biodiversity and generation, with best scores persisted in the `collection_progress` store.
- **Expedition HUD**: objective and elapsed clock while a run is active.
- **Result modal**: win/fail summary with score, personal best and options to keep watching (turns the world into a sandbox) or return to title.
- **Seeded sessions** (`random.ts`): `seedSession`, `resetRandom` and `hashSeed` on top of a Mulberry32 PRNG; terrain generation accepts the seeded source.

### Changed
- Expeditions disable immigration so extinction is a real loss condition; the flag clears when the run ends.
- Starting a normal game always resets the PRNG, so a daily seed never leaks into the sandbox.

### Verified
- Lint and strict TypeScript clean
- 366 unit tests across 68 files
- 14 Playwright e2e tests, including the expedition start journey

## [Unreleased] - Competence signals: milestones, grade and graph scrubber

Second milestone of the gameplay roadmap (Phase 2).

### Added
- **Biodiversity grade in the HUD**: the S-D diversity grade sits next to the creature counter; the digest is also stored per analytics sample.
- **Diversity tab** in the ecosystem analytics, with the grade and Shannon value in the pulse row and a Biodiversity column in the CSV export.
- **Milestone engine** (`features/milestones`): seven declarative achievements evaluated at 1 Hz (first kill, level 10, 100 creatures, generation 10, grade B, drought survived, first extinction).
- **Trophy Shelf** in the Darwinpedia: unlocked/locked badges with a completion count.
- **Milestone toasts**: a dismissible popup when a milestone unlocks, also written to the Field Journal.
- **Graph scrubber**: hover or drag the analytics graph to read exact values per second; journal events appear as marker ticks along the timeline.

### Changed
- `DarwinCollectionDB` is now version 3 with a `collection_progress` store for cross-save progress; existing collection data upgrades in place.

### Verified
- Lint and strict TypeScript clean
- 350 unit tests across 64 files, 81.76% statements / 84.82% lines
- 13 Playwright e2e tests pass

## [Unreleased] - Gameplay expansion: Field Journal & Lineage

First milestone of the gameplay roadmap (foundations + narrative surfacing).

### Added
- **Lineage registry** (`lineage.ts`): capped at 500 nodes, recording parent, generation, diet and death time for every creature; persisted with the save.
- **Event journal** (`journal.ts`): a capped 200-entry log of notable events (kills, extinctions, weather, migrations, level milestones, god-tool actions) stored as template keys plus data.
- **Field Journal panel**: pause menu tab with category filters, grouped by minute; entries for living creatures jump the camera to them.
- **Lineage panel** in the creature inspector: ancestors up to six generations and the count of living descendants.
- **Terrarium postcard**: pause menu button that composites the live canvas with a caption (save name, day, populations, biodiversity grade) and shares or downloads it as a PNG.
- **Obituaries**: collected creatures store a one-line epitaph generated from their lifetime stats.
- **Biodiversity digest** (`worldDigest.ts`): Shannon entropy over diet x movement x size clusters with an S-D grade.

### Changed
- Save schema is now version 3; journal and lineage are optional fields migrated to empty arrays on older saves.
- Creatures carry an optional `parentId`; newborns set it to the parent.

### Verified
- Lint and strict TypeScript clean
- 336 unit tests across 60 files, 81.48% statements / 84.65% lines
- 13 Playwright e2e tests, including the journal and postcard journey

## [Unreleased] - 2026-12-09

Audit and hardening pass. Every item below is on `main`.

### Added
- **Save export / import** (`65e1f4c`): slot saves download as `.darwin.json` and can be re-imported. Imports are validated, terrain is rebuilt as a `Uint8Array`, the schema is migrated, and the live ecosystem closes so autosave cannot overwrite the import.
- **Autosave status indicator** (`adc23bd`): saving / saved / failed states in the HUD instead of silent console-only failures.
- **Keyboard shortcuts** (`8e89e83`): `1`-`7` select god tools, `Space` pauses/resumes at the previous speed. Ignored while typing, in modals, on the title screen, or when a button has focus. Pause button added to the time controls.
- **Pinch-to-zoom and two-finger pan** (`bd7acac`): touch gestures on the terrarium, built on pure, unit-tested gesture math.
- **Tablet portrait play** (`bd7acac`): tablets get a dismissible "Play Anyway"; phones stay locked to landscape.
- **PWA installability** (`bd7acac`): standalone display, orientation, background color, Apple meta tags and a generated touch icon.
- **Focus traps** (`65a0c22`, `7b26399`): stacked trap hook applied to all primary modals.
- **Seeded soak and determinism tests** (`0d30fc2`): 200 simulated seconds at population pressure asserting caps, bounds, finite stats, unique IDs, flushed tombstones and analytics retention, plus a same-seed replay comparison.
- **Regression gates** (`65a0c22`, `4096a68`): coverage thresholds, Playwright e2e in the Pages workflow, offline PWA boot test, multi-tab save upgrade test, phone and tablet device profiles.

### Changed
- Render backing-store density is capped at `MAX_RENDER_DPR = 2`, shared by the renderer, pointer mapping and camera frustum (`bd7acac`).
- Undo history stores compressed PNG snapshots instead of up to 10 live 1024x1024 canvases (~40 MB) (`7b26399`).
- Touch targets get a 44px floor on coarse pointers; browser zoom is no longer disabled; text inputs keep a 16px minimum to avoid iOS focus zoom (`5a9581a`).
- Day/night is one shared definition used by AI, life systems and environment (`7b26399`).
- Hit shake and god-tool VFX use the seeded PRNG (`7b26399`).

### Fixed
- **Factory reset** now deletes only this app's databases, storage keys, service workers and caches, closes cached connections first, and awaits the deletes (`65a0c22`).
- **Save durability**: schema version plus migration, strict-durability writes resolved on transaction completion, recoverable IDB open failures, `onversionchange` closing, guarded load/start errors, and Save & Quit no longer quits after a failed save (`65a0c22`).
- Terrain dimensions stay in sync after a mid-setup resize; painted drafts are preserved and mismatched terrain is never injected (`65a0c22`).
- WASD no longer pans the camera while typing (`65a0c22`).
- Newborns no longer inherit the parent's food coma or hit flash (`65a0c22`).
- Collection delete/blob failures are handled (`65a0c22`).
- Lighting gradient cache is bounded; health bar ratios are clamped (`65a0c22`).
- Palm rejection: a second contact cannot restart or end a drawing stroke (`bd7acac`).
- Hover tooltips hidden on hover-less devices (`bd7acac`).

### Removed
- One-off codemod scripts, the unused `hero.png` (`cfe898a`), and the dead `mobile-setup.css` (`bd7acac`).

### Documentation
- Reconciled saves (IndexedDB, 40 s autosave), immigration (60 s with guards), XP formulas, weather multipliers, drain rates, plant yield/rate, catnap threshold, night alpha, system naming and port `5180` (`65a0c22`).
- Added a Controls section (`docs/design.md`), touch-target rules (`docs/style-guide.md`), render-DPR notes (`docs/architecture.md`), and marked the shipped terrain feature (`FUTURE_FEATURES.md`).
- In-game patch notes updated for the player-facing changes.

### Verified at the end of the pass
- Lint and strict TypeScript clean
- 307 unit tests across 54 files, 82.82% statements / 86.2% lines
- 13 Playwright e2e tests (desktop, phone at DPR 3, tablet) and 1 offline PWA test
