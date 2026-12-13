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
| Unit tests | 1489 passed, 6 diagnostic probes skipped, 188 files |
| Playwright e2e | 32 passed (desktop, phone, tablet) |
| Production build | succeeds |
| Production dependencies | 0 vulnerabilities |

Whole-tree unit coverage: **96.58% statements / 97.95% lines**, enforced by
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
`reproduction` is the one furthest from done (57.6%).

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

## Session handover - 2026-12-13 (migration damping)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### Shipped this session
- Extinction rescue sends exactly one founding pair per diet (the bonus third
  herbivore / second carnivore / second omnivore are gone).
- `IMMIGRATION_COOLDOWN` (120s) per rescued diet, tracked transiently in
  `scratchpad.immigrationCooldowns`.
- The balance probe still completes a full cycle; herbivores recover to 45 at
  15 minutes (was 10).

### Verification (last full run)
- Lint and strict TypeScript clean
- 1440 unit tests passed, 6 probes skipped, 181 files
- Coverage 96.64% statements / 97.91% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. More ecosystem damping is a design conversation, not a bug: the cycle is
   inherent. If asked, the levers are plant cap, carnivore hunt threshold and
   reproduction gates.
2. Faith/Fear power tree, or a Tier 2 item.

### Drift checks
- Immigration waves are always pairs; the cooldown map is transient and must
  stay out of saves.
- Do not "fix" the boom-bust by removing predators or immigration: the probes
  document the cycle as intended behaviour.

## Session handover - 2026-12-12 (core civilization audit)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### What the audit found
A starter world ran 20 simulated minutes without ever leaving Settlement
(nest + farm). Root causes, each confirmed by instrumenting the leading clan:

1. Work orders leaked past `MAX_WORKERS_PER_CLAN`, and the fixed cap of three
   starved a 60-member clan.
2. The 2-second gather window meant a plant eaten mid-chop wasted the trip;
   most trips failed.
3. A default sandbox has no rock at all, so stone (hut, granary, wall, shrine)
   was unobtainable.
4. Rock cells yielded one stone, mines were sited away from rock, and the few
   rock cells were mined out in a minute.

### Shipped this session
- Only the assigned crew keeps a site order; the crew is `3 + finished
  structures`, capped at 8.
- `GATHER_TIME` 0.5s, `STONE_PER_ROCK_CELL` 3, mines anchor to the nearest rock,
  and `seedStarterWorld` paints five rock patches when the world has terrain.
- A permanent civilization probe (`civilization.simulation.test.ts`, skipped
  unless `BALANCE_PROBES=1`) reports a starter world's trajectory every minute.

### Result
With the fixes, the probe reaches Village by ~4 min, Town by ~5-10 min and
**City-state at ~12 min**, then predator raids knock the nest down and the clan
rebuilds - a living cycle rather than a plateau.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1438 unit tests passed, 6 probes skipped, 181 files
- Coverage 96.63% statements / 97.91% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. Settlement resilience: raids can demolish a City-state (walls only shelter
   a 170px radius). Consider repair jobs or a wider wall claim.
2. Then the Faith/Fear power tree, or a Tier 2 item.

### Drift checks
- `MAX_WORKERS_CAP`, `GATHER_TIME` and `STONE_PER_ROCK_CELL` are the load-bearing
  settlement tunables; the probe is the regression check.
- Starter rock is painted into the terrain in `seedStarterWorld`, so a world
  without terrain skips it (tests use no-terrain mock worlds).

## Session handover - 2026-12-12 (the saga postcard)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### Shipped this session
- `drawPostcard(source, world, name, chapter?)` captions the latest chronicle
  chapter on a taller bar (104px minimum), so a shared postcard carries its era.
- The pause menu derives the chapter from `buildChronicle` at postcard time.
- The chronicle arc (chapters, clan pages, saga postcard) is complete.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1435 unit tests passed, 5 probes skipped, 181 files
- Coverage 96.73% statements / 97.94% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. The Faith/Fear power tree, or
2. Tier 2: predict-then-observe experiments, lesson mode, achievements album,
   accessibility pass.

### Drift checks
- The fourth `drawPostcard` argument is optional; every caller that omits it
  keeps the old 80px bar.
- The chapter is derived at share time, never stored on the save.

## Session handover - 2026-12-12 (chronicle clan pages)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### Shipped this session
- The Chronicle tab toggles between chapters and clan pages.
- `buildClanPages(world)` consolidates each living clan: members, stage,
  finished structures, surviving memes, culture, devotion, strongest ally and
  rival. Ties to extinct clans are dropped. Nothing is stored.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1433 unit tests passed, 5 probes skipped, 181 files
- Coverage 96.73% statements / 97.94% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. The saga postcard (last chronicle follow-up), or
2. the Faith/Fear power tree, or
3. Tier 2: predict-then-observe experiments, lesson mode, achievements album,
   accessibility pass.

### Drift checks
- Clan pages are a reading view: never store them or add a second registry.
- `livingIds` filters ties so an extinct clan cannot appear as an ally.

## Session handover - 2026-12-12 (the chronicle)

Latest commit: see `git log -1`. `main` is clean; commits are local until the user approves a push.

### Shipped this session
- `features/chronicle`: `buildChronicle` cuts the journal into chapters at a
  180-second silence or 12 entries, titling each by its most significant event
  (a fixed priority list). `formatChronicleTime` renders mm:ss.
- A Chronicle tab in the pause menu, newest chapter first, with every event.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1430 unit tests passed, 5 probes skipped, 180 files
- Coverage 96.77% statements / 97.99% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. Chronicle follow-ups: clan pages (settlements, knowledge, allies, rivals per
   clan) and the saga postcard, or
2. the Faith/Fear power tree, or
3. Tier 2: predict-then-observe experiments, lesson mode, achievements album,
   accessibility pass.

### Drift checks
- Chapters are derived, never stored. If you add a new journal text key worth
  titling a chapter, add it to `TITLE_PRIORITY` in `chronicle.ts`.
- The journal is capped at 200 entries: the chronicle is the recent story, not
  the full history.

## Session handover - 2026-12-12 (clan devotion and offerings)

Latest commit: see `git log -1`. `main` is clean and pushed.

### Shipped this session
- `Clan.devotion` (0-100, persisted, `SAVE_VERSION` 11): raised by shrine
  ticks (+0.5), offerings (+2), heals (+2) and blessings (+10); shaken by
  smites (-12).
- Shrine offerings consume one stored wood or stone per interval for +1 faith
  and +2 devotion; every 20 devotion adds +1 faith to the shrine's yield.
- The Settlements tab shows the devotion chip.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1418 unit tests passed, 5 probes skipped, 178 files
- Coverage 96.71% statements / 97.96% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. The Faith/Fear power tree (priced god powers beyond Bless/Dread), or
2. Tier 2: predict-then-observe experiments, lesson mode, achievements album,
   accessibility pass.

### Drift checks
- Devotion tuning lives in `settlements.ts` (`DEVOTION_*`); the save layer
  clamps the persisted value to 0-100 independently.
- Offerings compete with construction for the same stockpile: a shrine-rich
  clan will build slower. That is the intended trade-off, not a bug.

## Session handover - 2026-12-12 (shareable creature card)

Latest commit: see `git log -1`. `main` is clean and pushed.

### Shipped this session
- `utils/creatureCard.ts` composes a 600x800 PNG card (name, traits, kills,
  food, age, insight, epitaph) from the Darwinpedia hero image.
- The Share button on a collection entry exports it through the existing
  `canvasToBlob` + `shareOrDownloadPostcard` pipeline (share sheet or download).

### Verification (last full run)
- Lint and strict TypeScript clean
- 1414 unit tests passed, 5 probes skipped, 178 files
- Coverage 96.74% statements / 97.96% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. Back to civilization: per-clan devotion meters and offerings, or
2. Tier 2 items (predict-then-observe experiments, lesson mode, achievements
   album, accessibility pass).

### Drift notes
- All Tier 1 items (1-8) are now shipped. The ROADMAP is the source of truth
  for what is left.
- The card draws the already-rendered hero image; do not add a second image
  load path.

## Session handover - 2026-12-12 (naming and dynasties)

Latest commit: see `git log -1`. `main` is clean and pushed.

### Shipped this session
- Rename from the creature inspector header: `renameCreature` updates both the
  living creature and its lineage node, so future journal lines use the name.
- `getDynasty(lineage, id)` derives `House <earliest recorded ancestor>` on
  read. Nothing is persisted, so old saves show houses too and no migration was
  needed.
- The inspector shows the house chip under the vitals.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1409 unit tests passed, 5 probes skipped, 177 files
- Coverage 96.72% statements / 97.95% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. Tier 1 item 8: shareable creature card for the Darwinpedia entry, or
2. back to civilization: per-clan devotion meters and offerings.

### Drift checks
- Houses are derived, not stored: never add a `dynasty` field to the save
  without a migration; the lineage registry is the only source.
- Renaming goes through `renameCreature` so creature and lineage node cannot
  disagree.

## Session handover - 2026-12-12 (Hall of Fame)

Latest commit: see `git log -1`. `main` is clean and pushed.

### Shipped this session
- `features/hallOfFame`: a capped (60), ranked, cross-world registry in
  localStorage. `flushDeadEntities` is the single recording point, so combat
  and natural deaths both count exactly once. Legends are 5+ kills, 200+
  seconds old or level 5+.
- The Darwinpedia has a third view, Legends: rank, name, traits, clan,
  lifetime stats and the generated epitaph.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1402 unit tests passed, 5 probes skipped, 177 files
- Coverage 96.7% statements / 97.94% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. Tier 1 item 7: naming and dynasties, or item 8: the shareable creature
   card, or
2. back to civilization: per-clan devotion meters and offerings.

### Drift checks
- Hall entries are written only from `flushDeadEntities`; do not add another
  recording call in simulate or collision or a legend will be counted twice.
- The registry key is `darwins-canvas-hall-of-fame`; malformed JSON or denied
  storage must fall back to an empty Hall, never throw.

## Session handover - 2026-12-12 (Darwinpedia species cards)

Latest commit: see `git log -1`. `main` is clean and pushed.

### Shipped this session
- The Darwinpedia header now toggles between the creature catalog and a
  species shelf: all 27 diet/movement/size archetypes with a readable name and
  a real-world parallel, revealed only once collected.
- `features/collection/speciesCards.ts` holds the data; `SpeciesGrid` renders
  it and counts documented species.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1396 unit tests passed, 5 probes skipped, 175 files
- Coverage 96.76% statements / 97.97% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. Tier 1 item 6: Hall of Fame (legendary creatures persisted with their story
   and family tree), or item 7 naming/dynasties, or item 8 share card, or
2. back to civilization: per-clan devotion meters and offerings.

### Drift checks
- The species key (`diet|movement|size`) is shared by the grid, the sets strip
  and `collectionSets.ts`; a new trait value would need entries in all three.
- `speciesCards.test.ts` asserts all 27 archetypes have a unique card.

## Session handover - 2026-12-12 (allies join wars)

Latest commit: see `git log -1`. `main` is clean and pushed.

### Shipped this session
- `pullAllies` in `engine/war.ts`: while a pair is at war, a clan allied with
  one side loses `ALLY_WAR_DRAG` (1) relation per second with the other.
- Mutual friends stay out (allied with both), and pairs already at war are not
  dragged further. War declarations are journaled by `adjustRelation`.
- All of it remains transient except the relation values.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1391 unit tests passed, 5 probes skipped, 173 files
- Coverage 96.74% statements / 97.96% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. Formal peace deals or player-brokered diplomacy, or
2. per-clan devotion meters and offerings, or
3. Tier 1 items 5-8 (Darwinpedia cards, Hall of Fame, naming, share card).

### Drift checks
- `tickWar` iterates a snapshot of the relations array because `pullAllies`
  can create records mid-loop.
- Alliance drag is a relation change like any other: it must go through
  `adjustRelation` so wars are announced once.

## Session handover - 2026-12-12 (allied knowledge exchange)

Latest commit: see `git log -1`. `main` is clean and pushed.

### Shipped this session
- Allied trade now carries memes: each trade tick, one meme the teacher
  clan still holds can pass to a member of the student clan, both directions.
- `shareKnowledge(world, fromClanId, toClanId)` in `engine/culture.ts` owns the
  transfer and the journal line; `tickRelations` calls it only for allies.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1389 unit tests passed, 5 probes skipped, 173 files
- Coverage 96.73% statements / 97.96% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. Alliances that pull allies into wars, or formal peace deals, or
2. per-clan devotion meters and offerings, or
3. Tier 1 items 5-8 (Darwinpedia cards, Hall of Fame, naming, share card).

### Drift checks
- Knowledge is only real while a living member holds it: `shareKnowledge`
  gives the meme to a member as it registers it, or `teachKnowledge` would
  report it lost on the next pass.
- The trade loop calls `shareKnowledge` only at `ALLY_AT` or above.

## Session handover - 2026-12-12 (trade)

Latest commit: see `git log -1`. `main` is clean and pushed.

### Shipped this session
- Friendly settlements within 900px balance their stockpiled wood and stone
  every 10 seconds (2 units per resource for allies).
- Allies stop suffering border friction.
- `pairKey` now serves relations, trade and war; `clanStockpile` lives in
  `clans.ts` so relations can read stores without a cycle.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1387 unit tests passed, 5 probes skipped, 173 files
- Coverage 96.75% statements / 97.97% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. Alliances that pull allies into wars, or clan knowledge exchange through trade, or
2. per-clan devotion meters and offerings, or
3. Tier 1 items 5-8 (Darwinpedia cards, Hall of Fame, naming, share card).

### Drift checks
- Trade clocks are transient (`scratchpad.tradeTimers`); stockpiles are persisted
  on clans and normalized on load.
- `tickRelations` runs before `tickWar`; both iterate the same relation records,
  so never mutate the array while iterating it.
- Relations helpers (`getRelation`, `adjustRelation`) are the only way to touch
  a pair.

## Session handover - 2026-12-12 (organised war)

Latest commit: see `git log -1`. `main` is clean and pushed.

### Shipped this session
- `engine/war.ts`: at war, each side staffs a party of up to two adults that
  march on the enemy nest and batter it at 6 HP/s. Clans under four adults do
  not march; hungry warriors drop out.
- War exhaustion: three minutes at war forces the pair to -20 (uneasy peace),
  disbands the parties and writes a journal line.
- War declarations are journaled when a pair crosses the threshold; a sieged
  structure gets its own line.
- War parties and clocks are transient scratchpad data - no save schema change.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1383 unit tests passed, 5 probes skipped, 173 files
- Coverage 96.75% statements / 97.98% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. Trade and diplomacy beyond war (clan trade caravans, alliances), or
2. per-clan devotion meters and offerings, or
3. Tier 1 items 5-8 (Darwinpedia cards, Hall of Fame, naming, share card).

### Drift checks
- War state is all transient (`scratchpad.warParties`, `warTimers`); the only
  persisted diplomacy is `WorldState.relations`. `resetWorld` clears both maps.
- `updateWar` runs after `updateWork` so war steering wins; assigning a party
  deletes the warrior's work order.
- War tuning lives at the top of `war.ts`; the exhaustion test seeds
  `warTimers` directly instead of running 180 ticks.

## Session handover - 2026-12-12 (clan relations)

Latest commit: see `git log -1`. `main` is clean and pushed.

### Shipped this session
- Persisted pairwise clan relations (`engine/relations.ts`, `WorldState.relations`,
  `SAVE_VERSION` 10): one record per unordered pair, -100..100, capped at 200.
- Hooks: cross-clan mating +8, kills -12, raids -1 per raider, border friction
  -0.05/s between nests within 450px, decay +0.03/s toward neutral.
- War (-50) blocks cross-clan courtship.
- The Clans tab shows the three strongest ties per clan.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1375 unit tests passed, 5 probes skipped, 172 files
- Coverage 96.81% statements / 98.04% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. Organised war: raids between clans, warriors, war exhaustion, peace deals, or
2. per-clan devotion meters and offerings, or
3. Tier 1 items 5-8 (Darwinpedia cards, Hall of Fame, naming, share card).

### Drift checks
- Relations are one record per pair with `a < b`; always go through
  `adjustRelation`/`getRelation`, never index the array directly.
- `tickRelations` runs in the 1 Hz block after settlements; it prunes extinct
  pairs and creates records only through friction or the event hooks.
- `SAVE_VERSION` is 10; `sanitizeRelations` orders, dedupes and clamps imports.

## Session handover - 2026-12-12 (predator raids)

Latest commit: see `git log -1`. `main` is clean and pushed.

### Shipped this session
- Hungry carnivores of another clan raid finished structures (2 HP per raider
  per 1 Hz settlement tick). A finished wall of the owning clan blocks the
  raid; unattended structures heal 1 HP/s.
- A structure at zero health is removed with a journal line, and the clan
  rebuilds that type from its ladder.
- The Settlements HUD shows a health bar (and a percentage in the slot label)
  for damaged buildings.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1361 unit tests passed, 5 probes skipped, 171 files
- Coverage 96.81% statements / 98.01% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. Clan warfare: relations, raids between clans, war exhaustion (Phase 3), or
2. per-clan devotion meters and offerings, or
3. Tier 1 items 6-8 (Darwinpedia cards, Hall of Fame, naming/dynasties).

### Drift checks
- Raid tuning lives in `settlements.ts` (`RAID_RADIUS`,
  `RAID_DAMAGE_PER_RAIDER`, `STRUCTURE_REGEN`); walls are never sheltered by
  themselves.
- `killStructure` only flags the id - `flushDeadEntities` removes it, so tests
  assert `scratchpad.deletedStructureIds`, not array length.

## Session handover - 2026-12-12 (devotion and priced powers)

Latest commit: see `git log -1`. `main` is clean and pushed.

### Shipped this session
- One devotion pool on the world (faith and fear), persisted as `SAVE_VERSION`
  9 and shown in the God Toolbar.
- Heals earn faith, smites earn fear, shrines amplify heals. The
  Settlements-tab Blessing spends faith; the new Bless and Dread god tools
  spend 10 of their resource as radius miracles (unaffordable tools disabled).
- Per-clan faith was folded into the pool by the migration and dropped from
  the clan record.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1356 unit tests passed, 5 probes skipped, 171 files
- Coverage 96.82% statements / 98.01% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. Per-clan devotion meters (faith/fear per clan), offerings and Faith/Fear
   powers beyond the two tools, or
2. Tier 1 items 6-8 (Darwinpedia cards, Hall of Fame, naming/dynasties).

### Drift checks
- `SAVE_VERSION` is 9; `migrateSave` folds clan faith into `devotion` and
  `sanitizeClan` deletes the legacy field.
- The toolbar meter reads `worldRef` at 1 Hz; costs live in
  `constants/godTools.ts` for both the button and the handler.
- Short-screen toolbar layout: 3 grid columns at max-height 500, 4 at 360 -
  the e2e HUD overlap test is the guard.

## Session handover - 2026-12-12 (faith from deeds, the blessing)

Latest commit: see `git log -1`. `main` is clean and pushed.

### Shipped this session
- A player heal credits the healed creature's clan with faith; each finished
  shrine amplifies the gain (`creditFaith` in `engine/settlements.ts`).
- The Settlements tab spends 15 faith on a Blessing: all members are mended
  and three plants seed around the nest, cap-aware (`blessSettlement`). The
  journal records it.
- Faith was already persisted (`SAVE_VERSION` 8), so there is no schema change.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1348 unit tests passed, 5 probes skipped, 170 files
- Coverage 96.89% statements / 98.09% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. Faith/Fear powers with costs (roadmap item 12), with fear as the second
   devotion meter, or
2. Tier 1 items 6-8 (Darwinpedia cards, Hall of Fame, naming/dynasties).

### Drift checks
- `blessSettlement` is the only faith spender; the HUD button reads the same
  `BLESSING_COST`, so keep them in one place.
- Faith has no cap - a long-running shrine-rich world can bank a lot. The HUD
  floors it for display.

## Session handover - 2026-12-12 (walls, shrines, City-state)

Latest commit: see `git log -1`. `main` is clean and pushed.

### Shipped this session
- WALL and SHRINE at the end of the build order, rendered and validated.
- Walls shelter their clan: combat damage against sheltered members is
  halved. The sheltered set is refreshed at 1 Hz in `tickSettlements`
  (`scratchpad.shelteredIds`), so combat stays O(1) per pair.
- Shrines bank faith (`Clan.faith`, `SAVE_VERSION` 8) and mend nearby members
  every interval. Faith has no spender yet - that is the Phase 3 economy.
- City-state stage when all seven structures stand; the Settlements HUD shows
  faith and the new ladder slots.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1341 unit tests passed, 5 probes skipped, 170 files
- Coverage 96.92% statements / 98.1% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. Phase 3 faith: spend faith on priced god powers (Faith/Fear), or
2. near-term Tier 1 items 6-8 (Darwinpedia cards, Hall of Fame, naming).

### Drift checks
- `SAVE_VERSION` is 8; `VALID_STRUCTURE_TYPES` in `saveSystem.ts` must list
  every `StructureType`.
- `shelteredIds` is derived at 1 Hz and never saved. Walls have health, but
  nothing damages them yet - raids are the future consumer.

## Session handover - 2026-12-12 (settlement HUD)

Latest commit: see `git log -1`. `main` is clean and pushed.

### Shipped this session
- A Settlements tab in the pause menu (`features/settlements`): one card per
  living clan with the derived stage, the five-building ladder (built /
  building with live progress / open), the nest stockpile, the working count
  and the next requirement.
- The Clans tab keeps identity and culture only; the stage, building and
  stockpile chips moved out.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1337 unit tests passed, 5 probes skipped, 170 files
- Coverage 96.91% statements / 98.08% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. Walls and shrines: new structure types, effects, build order, artwork.
2. Keep the near-term roadmap (`docs/ROADMAP.md`) Tier 1 items 6-8 in view.

### Drift checks
- The settlement ladder renders from `BUILD_ORDER`, so a new structure type
  appears in the HUD automatically - give it a `STRUCTURE_DEFS` entry and add
  it to `VALID_STRUCTURE_TYPES` in `saveSystem.ts`.

## Session handover - 2026-12-12 (carry capacity and stockpile)

Latest commit: see `git log -1`. `main` is clean and pushed.

### Shipped this session
- Carry capacity by creature size (SMALL 1, MEDIUM 3, LARGE 8): a worker
  harvests until its load is full, then hauls the whole load in one trip.
  Mature plants yield 2 lumber, sprouts 1.
- The clan stockpile (`Clan.stockpile`, `SAVE_VERSION` 7): the finished nest
  is the depot; surplus deliveries bank there and construction loads from it
  before harvesting wild plants or rock.
- The Clans tab shows the stockpile and the next building in the settle order.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1333 unit tests passed, 5 probes skipped, 169 files
- Coverage 96.89% statements / 98.09% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. The full settlement HUD (a panel with stage, structures, stockpile, next
   requirement) rather than the chip in the Clans tab.
2. Structures beyond the five: walls and shrines, tying into defence and faith.
3. Keep the near-term roadmap (`docs/ROADMAP.md`) Tier 1 items 6-8 in view.

### Drift checks
- `SAVE_VERSION` is 7. Clan stockpiles are normalized for every version in
  `migrateSave`, so a v6 save and a malformed import both load with zeros.
- Carry capacity lives in `settlements.ts` (`CARRY_CAPACITY`); `Creature.size`
  is the only input, so creators that bypass `calculateCreatureStats` still work.

## Session handover - 2026-12-12

Latest commit: `e762f95`. `main` is clean and pushed.

### Shipped this session
- UI/UX audit (`docs/UI_UX_AUDIT.md`) plus design-token fixes (missing `--font-heading`, `--text-*` scale, `--shadow-btn-red`, colour/radius drift).
- World Setup: in-game camera-tilt map preview, colour-matched brush chips, inline brush-size slider, readiness summary, clearer Start state.
- Creature inspector: valid placeholder drawing data URLs (raw `#` truncated the SVG), preview no longer flex-collapsed.
- Water escape: shore search runs to the map edge, no passive healing while drowning, occasional instead of near-permanent flash.
- `FirstSteps` guided first-session checklist (roadmap item 1): 25 RP reward, persisted progress. Commit `285b333`.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1163 unit tests passed, 5 probes skipped, 153 files
- Coverage 96.86% statements / 98.02% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. Roadmap item 5 - Research tree - **done**, see the next session entry.
2. Item 2 - Goal chips (generalize `FirstSteps`).
3. Item 3 - "Why it died" post-mortems from analytics.
4. Item 4 - Food web panel in Stats.
Each item: lint + typecheck + coverage gate + e2e green before commit, with a CHANGELOG entry.

### Drift checks
- The CI gate is committed and pushed; the git credential carries the `workflow` scope.
- Re-check `docs/QUALITY.md` mutation figures before quoting them - they predate this session's engine changes.

## Session handover - 2026-12-12 (settlements)

Latest commit: see `git log -1`. `main` is clean and pushed.

### Shipped this session
- Civilization Phase 2a and 2b: structures and work. `world.structures` with
  deferred deletion, save support (`SAVE_VERSION` 6), depth-sorted rendering
  and World Map dots; `engine/settlements.ts` with clan blueprint staking,
  wood gathered from plants, hauling and building; nests anchor clans and
  newborn spawns; farms grow food, huts shelter, granaries feed the starving;
  the Clans tab shows structure counts and the derived settlement stage.
- Before that: Phase 1 (clan identity, culture as memes), the 4x world size and
  the World Map overlay.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1326 unit tests passed, 5 probes skipped, 169 files
- Coverage 96.85% statements / 98.06% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. Carry capacity and a clan resource stockpile, so building competes with
   feeding more visibly.
2. The full settlement HUD (a panel with stage, structures, stockpile) rather
   than the current Clans-tab chip.
3. Structures beyond the five: walls and shrines tie into defence and faith.
4. Keep the near-term roadmap (`docs/ROADMAP.md`) Tier 1 items 6-8 in view.

### Drift checks
- `SAVE_VERSION` is 6; bump it and add a migration branch for every new
  persisted field.
- Work orders are transient - never add them to the save schema.

## Session handover - 2026-12-12 (clan identity)

Latest commit: see `git log -1`. `main` is clean and pushed.

### Shipped this session
- Civilization Phase 1: clan identity and culture as memes. A capped,
  persisted clan registry, automatic clan assignment on every spawn
  (inherit / join / found), three founding clans in a starter world,
  extinction records with journal lines, colour rings at zoom, an inspector
  row and a Clans tab in the pause menu. On top of that, knowledge memes:
  creatures carry knowledge ids, memes spread by teaching within 250px and by
  inheritance from both parents, and are lost when the last holder dies.
  `SAVE_VERSION` 5 migrates older saves.
- Before that: the 4x Continental world size, the World Map overlay, and the
  civilization-era roadmap in `docs/CIVILIZATION_ROADMAP.md`.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1293 unit tests passed, 5 probes skipped, 167 files
- Coverage 96.88% statements / 98.01% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. Civilization Phase 2 - settlements: structures, resources, work AI; the
   design and the save-schema plan are in `docs/CIVILIZATION_ROADMAP.md`.
2. Keep the near-term roadmap (`docs/ROADMAP.md`) Tier 1 items 6-8 in view:
   species cards, Hall of Fame, naming/dynasties.

### Drift checks
- `SAVE_VERSION` is 4; bump it and add a migration branch for every new
  persisted field.
- Membership is derived, never stored: do not add a member list to `Clan`.

## Session handover - 2026-12-12 (goal chips, post-mortems, food web)

Latest commit: see `git log -1`. `main` is clean and pushed.

### Shipped this session
- Roadmap items 2, 3 and 4 in one batch:
  - `features/goals`: rotating goal chips (three active, progress detectors,
    localStorage persistence). It replaces `FirstSteps` while keeping the
    `quest:first-steps` reward key.
  - `features/postmortem`: a "why it died" toast driven by the journal, plus
    drowning attribution for natural deaths in water (`simulate.ts`).
  - `ui/FoodWebPanel`: a Food Web tab in the analytics panel (one row per
    species cluster, live counts, predator/prey links).
- The roadmap queue is now empty; the next pick is Tier 1 item 6 (Darwinpedia
  species cards) or item 7 (Hall of Fame).

### Follow-up fixes (same session)
- Reviewed the batch and fixed the findings: dismissal lifecycle, birth/release detectors, kill-counter source, damage provenance for drowning, narrow-screen goal card, live-region noise, reward retry queue and the shared tool order.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1239 unit tests passed, 5 probes skipped, 162 files
- Coverage 96.89% statements / 98.04% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

## Session handover - 2026-12-12 (research tree)

Latest commit: `2b02283`. `main` is clean and pushed.

### Shipped this session
- Roadmap item 5, the Research tree: 8 nodes across 3 tiers in the pause menu
  (`features/research` for the config and the effect totals, `ui/ResearchPanel`
  for the tree). Ownership is an id in the rewards `unlocks`, so purchases are
  idempotent. Every node has a wired effect: a 4th Active Research pin,
  starting plants/creature bonuses, the Bloom god tool, a 5x5 Thicket brush,
  two creation decals and a wider World Builder brush.
- Rewards now load when a world is entered, so all four consumers see the
  player's tree from the first frame.

### Verification (last full run)
- Lint and strict TypeScript clean
- 1198 unit tests passed, 5 probes skipped, 157 files
- Coverage 96.9% statements / 98.03% lines (gate 95/88/94/96)
- 32 Playwright e2e tests

### Task list for the next agent (in order)
1. Roadmap item 2 - Goal chips (generalize `FirstSteps`).
2. Item 3 - "Why it died" post-mortems from analytics.
3. Item 4 - Food web panel in Stats.

### Drift checks
- `RESEARCH_LOCKED_GOD_TOOLS` / `RESEARCH_LOCKED_DECALS` must stay in sync with
  the node effects; `researchConfig.test.ts` asserts it.
- Starting bonuses apply to sandboxes only - expeditions must stay
  seed-identical (the daily terrarium depends on it).
