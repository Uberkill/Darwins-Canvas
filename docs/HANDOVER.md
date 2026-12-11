# Handover

Snapshot for picking the work back up in a fresh session. The living records are
`CHANGELOG.md` (every batch) and `docs/AUDIT.md` (the audit register); this file
is the short version.

## Repo state

- Location: `C:\Users\oob\.gemini\antigravity\scratch\Darwins-Canvas`
- `main` is clean and pushed (see `git log -1` for the latest batch commit).
- One local change is kept out of every commit on purpose:
  `.github/workflows/deploy.yml` (the CI gate), because the current git
  credential is an OAuth app without the `workflow` scope. Push it with a
  workflow-scoped token.

## Where the work stands

The full-system audit (112 findings, `docs/AUDIT.md`) is complete, and a
long coverage campaign followed it. Latest full verification:

| Check | Result |
|---|---|
| Lint (`oxlint`) | clean |
| Typecheck (`tsc -p tsconfig.app.json`) | clean |
| Unit tests | 944 passed, 5 diagnostic probes skipped, 137 files |
| Playwright e2e | 32 passed (desktop, phone, tablet) |
| Production build | succeeds |
| Production dependencies | 0 vulnerabilities |

Whole-tree unit coverage: **94.0% statements / 95.8% lines**, enforced by the
gate in `web/vite.config.ts` (currently 88/80/82/90).

## Commands

From `web/`:

- `npm test` - unit tests
- `npm run test:coverage` - with the whole-tree gate
- `npm run test:e2e` - Playwright (starts its own server)
- `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`
- `npm run build`

Balance/diagnostic probes are skipped unless `BALANCE_PROBES=1`.

## What is left

Coverage (diminishing returns, all defensive paths):

- `engine/audioEngine.ts` - a few asset-loading guards
- `utils/saveSystem.ts`, `features/collection/collectionDB.ts` - IndexedDB
  error/abort/blocked handlers
- `ui/components/UpdatePrompt.tsx` - a few minimised-state branches
- `main.tsx` and `design-system.tsx` - entry and dev-showcase files, left at zero

Blocked on the outside world:

- CI gate push - needs a workflow-scoped credential
- Physical-device matrix (iOS Safari, iPad, low-end Android)
- Human playtesting for feel and balance

## Working conventions worth keeping

- Read a file (and any existing test) before writing or overwriting it - once a
  new `audioEngine.test.ts` replaced an existing suite and dropped coverage.
- Keep the design system: tokens, chunky borders, hard shadows, no emojis in UI.
- Determinism: no `Math.random` in the render path; seeded randomness in the
  engine.
- Every batch ends with lint + typecheck + coverage + e2e before it is committed.
