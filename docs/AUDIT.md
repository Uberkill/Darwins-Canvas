# Quality Audit - December 2026

> A dated snapshot of a full-system audit. It records what was found, fixed, and
> deliberately kept - it is not a living specification. Numbers are as measured
> on 2026-12-10.

## Scope and method

Five independent deep-dive reviews covered the whole codebase:

| Subsystem | Scope |
|---|---|
| Engine & AI | `web/src/engine/**`, constants |
| Renderer & performance | `web/src/renderer/**`, game loop, drawing hooks |
| UI, React & accessibility | `web/src/ui/**`, stores, hooks, design system |
| Persistence & features | saves, collection, rewards, milestones, scenarios, tracking, autosave |
| Tests, build & docs | test suite, configs, PWA, workflows, documentation |

Every reported finding was verified against the actual code before being
changed, and each fix carries a regression test where the environment allows
(jsdom cannot exercise real canvas rendering, for example).

## Baseline at audit start

- 249 TypeScript source files, 82 test files
- 453 unit tests, 23 Playwright e2e tests
- Coverage: 82.0% statements, 79.9% branches, 76.8% functions, 84.3% lines
  **of the files tests imported**. With every source file counted the real
  figure was 55.4% statements / 56.4% lines - the original floor was measuring
  a subset. The gate now includes the whole tree at an honest floor.
- Production dependencies: 0 known vulnerabilities (the dev toolchain had 26
  advisories, all build/test-only)

## Verification after the fix passes

| Check | Result |
|---|---|
| Lint (`oxlint`) | clean |
| Typecheck (`tsc -p tsconfig.app.json`) | clean |
| Unit tests | 1140 passed, 5 diagnostic probes skipped, 150 files |
| Playwright e2e | 32 passed (desktop, phone, tablet) |
| PWA offline e2e | 1 passed (production service worker) |
| Production build | succeeds |
| Production dependencies | 0 vulnerabilities |

A follow-up coverage campaign (separate from the bug register) added tests for
the previously untested core: the game loop, renderer, lighting and effect
passes, sprite baker, creation canvas, Darwinpedia modal, camera system, god
tools, milestones, expeditions and the App entry flow. Whole-tree coverage
went from 55.4% at the first honest measurement to **97.0% statements / 98.1%
lines**, and the coverage gate in `vite.config.ts` tracks that (95/88/94/96).

Mutation testing (Stryker, command runner) was added on top of the coverage
work to check that the tests assert rather than just execute: `saveSystem.ts`
scores 79.6%, `graphScrub.ts` 90.5% and `reproduction.ts` 57.6% after triage.
The setup and the triage record live in `docs/QUALITY.md`.

Reproduce:

```bash
cd web
npm run lint
npm run typecheck
npm run test:run
npm run test:e2e
npm run test:e2e:pwa
npm run build
```

## Fix passes

Each row is one verified, tested batch pushed to `main`.

| Commit | Area |
|---|---|
| `ef9fc56` | Confirm-dialog Enter, stuck terrain cancel, blank-world save overwrite, bake lockup, save-list race, midnight load, PWA update guard, exact empty-canvas scan, zero-alloc squash |
| `6e3dcf1` | Corpse actions, double mating cost, floating sleepers, courtship drowning, inverted damage analytics, Bloom cap bypass, exact plant spacing, stale AI maps on reset |
| `58e7362` | Failed rewards/milestone reads can no longer wipe progress |
| `9e2be6e` | Live DPR on browser zoom, `pointercancel`, deterministic terrain grain, cached sky gradient |
| `8014da5` | One shared creature picker for hover and tap, viewport culling, stable lighting gradients, dust `dt`, speech-bubble shake |
| `5aed99b` | Autosave sequencing, expedition unload guard, bounded imports, persistent-storage request |
| `a9717be` | Short-screen modal scrolling, 0.8x scale floor on touch, target sizes, tab semantics |
| `f12c6ae` | CSP moved to the top of `<head>`, shipped preview page removed, critical-flow e2e (create, save/reload) |
| `d6921cb` | Documentation matched to the code, diagnostic probes no longer masquerade as tests, terrain-generator tests |
| `6ded968` | Save before PWA update reload, real portrait lock (inert + focus trap), tooltip semantics, thumbnail fallback, unused ESLint stack removed |
| `24d019a` | Creature/plant records validated and repaired on load |
| `581d0ac` | Save-slot metadata mirror (v2 database) so listing slots does not load every save |
| `e115c8b` | Monotonic catalog numbers, abort-safe collection writes, daily-reward high-water mark |
| `3defda5` | Blocked IndexedDB opens reject; factory reset no longer fakes success |
| `048a3d2` | Tracking survives reloads and is reconciled per world |
| `75025cc` | Version injected from `package.json`, audio cache revalidates |
| `f05b865` | Darwinpedia reads IDLE thumbnails instead of full blobs |
| `88e2954` | One running tab at a time (Web Locks), Darwinpedia capped with a storage meter |
| `7d10d66` | Inspector polls at 7 Hz, scenario records merged, audio cache namespaced |
| `b45de89` | Duplicate sprite sets re-linked on load, phantom SFX entries removed |
| final | Legacy saves without terrain no longer inherit the previous world's terrain |

## Open items

### Kept deliberately

1. **White text on accent colours** fails WCAG AA (1.55:1 - 2.68:1). A
   side-by-side comparison with dark text was produced; the product owner chose
   to keep the current look. This remains a known accessibility limitation.
2. **`.app-container { overflow: hidden }`** contradicts the style guide. The
   decorative polka-dot background is positioned at -50% and relies on that
   clipping; removing it would make the background scrollable. The real fix is
   moving negative-offset close buttons inside their panels - a visual-identity
   decision.
3. **Renderer micro-optimisations not taken**: per-entity string keys, boss-aura
   gradient churn, synchronous PNG undo snapshots, synchronous terrain bake, and
   full rendering while paused. Each is a measurable performance project of its
   own; culling, allocation and gradient-cache fixes landed instead.
4. **`pagehide` autosave is best-effort** - inherent to page teardown, mitigated
   by the 40 s interval and save-before-update.

### Needs hardware or a human

- Physical-device matrix: iOS Safari, iPad, low-end Android (memory limits,
  touch behaviour, real DPR changes).
- Human playtesting for feel and balance - automated probes can only show
  numbers, not fun.

### Resolved during the quality campaign

- **Simulation nondeterminism tied to creature IDs.** The soak determinism
  test intermittently diverged (3 of 8 paired runs). With `crypto.randomUUID`
  stubbed, 0 of 8 diverged. Root cause: `collision.ts` ordered each combat pair
  with `a.id >= b.id` - a string comparison of random UUIDs - so the order of
  side effects (death handling, plant spawns, seeded-random draws) flipped
  between runs. Pairs are now ordered by array position; six consecutive soak
  runs are stable.

### Blocked on credentials

- The CI gate (`verify` job in `.github/workflows/deploy.yml`: lint, typecheck,
  unit, e2e, build before deploy, `npm ci`) is written and verified locally, but
  the current git credential (an OAuth app without the `workflow` scope) cannot
  push changes under `.github/workflows/`. It is pending on a workflow-scoped
  credential.
