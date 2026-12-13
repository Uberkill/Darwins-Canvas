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


## Archive

Older session snapshots live in `handover-archive.md` so this file stays readable.

