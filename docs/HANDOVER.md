# Handover

Snapshot for picking the work back up in a fresh session. The living records are
`CHANGELOG.md` (every batch) and `docs/AUDIT.md` (the audit register); this file
is the short version.

## Repo state

- Location: `C:\Users\oob\.gemini\antigravity\scratch\Darwins-Canvas`
- `main` is clean and pushed (see `git log -1` for the latest batch commit).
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
| Unit tests | 1140 passed, 5 diagnostic probes skipped, 150 files |
| Playwright e2e | 32 passed (desktop, phone, tablet) |
| Production build | succeeds |
| Production dependencies | 0 vulnerabilities |

Whole-tree unit coverage: **97.0% statements / 98.1% lines**, enforced by the
gate in `web/vite.config.ts` (currently 95/88/94/96). Mutation testing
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
1. Roadmap item 5 - Research tree (see `docs/ROADMAP.md`, "Queued implementation notes").
2. Item 2 - Goal chips (generalize `FirstSteps`).
3. Item 3 - "Why it died" post-mortems from analytics.
4. Item 4 - Food web panel in Stats.
Each item: lint + typecheck + coverage gate + e2e green before commit, with a CHANGELOG entry.

### Drift checks
- The CI gate is committed and pushed; the git credential carries the `workflow` scope.
- Re-check `docs/QUALITY.md` mutation figures before quoting them - they predate this session's engine changes.
