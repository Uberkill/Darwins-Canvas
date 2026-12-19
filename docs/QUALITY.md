# Quality: testing and documentation

How Darwin's Canvas is tested and documented today, and the deliberate next
steps. Written 2026-12; the numbers live in `docs/HANDOVER.md` and
`CHANGELOG.md`, this file is about the approach.

## Inventory (current)

- **Unit / integration**: Vitest + jsdom, 212 test files, whole-tree coverage
  gated at 95/88/94/96 in `web/vite.config.ts`. Shared harnesses:
  `src/test/fakeCanvas.ts` (fake 2D context, image loader), `src/test/raf.ts`
  (manual rAF driver), `src/test/factories.ts` (world/creature/plant).
- **End-to-end**: Playwright across desktop, phone and tablet projects
  (`web/e2e/`), an accessibility scan of the main screens
  (`e2e/a11y.spec.ts`, axe), visual-regression baselines for the static entry
  screens (`e2e/visual.spec.ts`, Windows-recorded), plus a PWA offline suite
  against the production service worker.
- **Simulation probes**: balance, soak and civilization suites that are
  skipped unless `BALANCE_PROBES=1`.
- **Docs**: `docs/architecture.md`, `docs/design.md`, `docs/style-guide.md`,
  `docs/TERRAIN_SYSTEM_ARCHITECTURE.md`, `docs/AUDIT.md` (register),
  `docs/HANDOVER.md`, `CHANGELOG.md`, `README.md`, `FUTURE_FEATURES.md`.

## Vocabulary worth using

- **Test pyramid**: many unit, fewer integration, few e2e.
  https://martinfowler.com/articles/practical-test-pyramid.html
- **Mutation testing** (mutation score, surviving mutants): measures whether
  tests assert, not just execute. https://stryker-mutator.io
- **Property-based testing** (arbitrary, invariant, shrinking):
  https://fast-check.dev
- **Flaky-test policy** (quarantine, retry budget): a flake is a bug.
  https://testing.googleblog.com/2016/05/flaky-tests-at-google-and-how-we.html
- **Visual regression** (screenshot baselines):
  https://playwright.dev/docs/test-snapshots
- **ADR** (Architecture Decision Record):
  https://adr.github.io
- **Characterization / golden-master test**: pin behaviour by recording it.
- **Living documentation**: docs kept true by machinery, not discipline.
- **Fault injection**: forcing error paths (IndexedDB aborts, blocked opens).
- **Hardware-in-the-loop / device farm**: real phones.

## Mutation testing (set up)

`web/stryker.config.json` uses Stryker's command runner (there is no official
Stryker plugin for Vitest 4 yet). `npm run mutate:save` mutates
`src/utils/saveSystem.ts` and runs its two test files per mutant.

First results:

- `saveSystem.ts`: **80.91%** after triage - 639 mutants, 493 killed, 122 survived, 24 timed out (the earlier 78.4% came from the same mutant set; the new tests pin the import cap boundary at exactly 5000 entities, the world-dimension boundaries, a minimal save with no terrain, malformed plants/journal/clan/lineage records dropped on load, and the v8-to-v9 faith carryover counting only finite clan faith). Survivors are idempotent migration steps, defensive validation sub-branches of imported entities, abort fallbacks when the transaction carries no error, and equivalent branches JSON input can never reach (a real `Uint8Array` terrain or a real `NaN` dimension).
- `graphScrub.ts` (validation run): **90.5%** - 4 survivors, all equivalent mutants.
- `reproduction.ts`: **87.2%** after triage - 333 killed, 49 survived of 382 (was 57.6%: the survivor-driven contracts suite now pins per-diet thresholds, cooldowns and chances, mate eligibility guards, exact-threshold boundaries, bond reunion radius, inheritance averaging, mutation bounds and spawn offset/clamping). The survivors left are population-cap guards already covered by inner checks, single-tick bookkeeping counters, and the shared mate-search buffer that every search overwrites - equivalent or low-value mutants, triaged and left alone.

- `collectionDB.ts`: **85.1%** after triage - 221 mutants, 163 killed, 33 survived, 25 timed out (was 67.9%: the rewards and scenario-progress read/write paths had no tests at all). Survivors are IndexedDB open/upgrade error paths that fake-indexeddb cannot force, transaction-abort side effects, and equivalent mutants.

- `useSingleTabWriter.ts`: **88.5%** after triage - 52 mutants, 46 killed, 6 survived (was 61.5%: the no-locks fallback, the `ifAvailable` request, a rejected lock request, unmount cleanup and the stop-world dependency were untested, and the fake now models that a granted lock is held until its callback settles). The survivors are equivalent mutants: an initial state the effects overwrite, the `typeof navigator` guard, and dependency arrays over stable callbacks.

- `collision.ts`: **52.8%** after triage - 426 mutants, 224 killed, 201 survived, 1 timed out (was 30.75%: contract tests now pin one damage exchange per pair in array order, damage-analytics credit per diet, the hurt-sound throttle, the prey-first death branch, energy and eating timers per food kind, and the z-gate boundaries for combat and feeding). Survivors are radius arithmetic and diet-branch mutants that need exact geometric setups - left for a dedicated pass, not chased.

Survivors are triaged, not chased: a survivor that reveals a missing assertion
gets a test, while equivalent mutants - mutations no test could ever
distinguish - are documented and left alone. The remaining `saveSystem`
survivors are mostly IndexedDB error handlers that fake-indexeddb cannot
trigger.

## Next steps, in priority order

1. **Mutation testing on the critical paths** - `reproduction` is at 87.2%,
   `useSingleTabWriter` at 88.5%, `collectionDB` at 85.1% and `saveSystem` at
   80.9%. All the paths named here are now measured; raise the lowest next.
   Coverage is already high; this is the honest measure of assertion quality.
2. **Golden-master simulation tests** - baseline in place:
   `engine/goldenMaster.test.ts` pins the seeded starter world at 10 s and
   30 s as labelled sub-digests (creatures, flora, structures, clans, journal,
   analytics), with the PRNG seeded and `crypto.randomUUID` stubbed. Extend it
   with a civilization scenario before calling the idea exhausted.
3. **Visual-regression baselines** - baseline in place for the static entry
   screens (title, world setup) on all three profiles. The live HUD was tried
   and dropped on purpose: its text races the simulation tick, so the same
   build produced different shots; revisit with a frozen-world capture (pause
   before the first tick) if it is wanted.
4. **Accessibility scan in e2e** - done: `e2e/a11y.spec.ts` scans the main
   screens with axe; contrast stays excluded as the documented decision.
   Extend it to the deep panels (journal, clans, research) next.
5. **Frame-time budget probe** - done: `engine/frameBudget.test.ts` asserts
   the simulation's best-of-5 p95 tick stays under 12 ms on a 150-creature
   world (a 16.67 ms frame at 60fps; idle p95 ~1.6 ms). Loose on purpose - it
   catches order-of-magnitude regressions, not 10% drift, and the best-of
   rounds keep it quiet under the parallel suite's CPU contention.
6. **Flake quarantine policy** - done: a flake is a bug. An intermittently
   failing test is tagged `@quarantined` in its title (the gate script
   `npm run test:e2e` excludes it), carries a
   `// @quarantine owner:... since:... expires:... reason:...` comment above
   it, and `npm run quarantine:check` fails once the entry expires. Run
   quarantined tests deliberately with `npm run test:e2e:quarantine`. Example
   from this session: the sandbox HUD axe scan flaked on `page-has-heading-one`
   under parallel load - a missing `<h1>`, fixed with a visually hidden heading
   instead of a retry.
7. **ADRs** - the load-bearing decisions are recorded in `docs/decisions/`
   (one running tab, Darwinpedia cap, contrast kept, canvas pointer mapping,
   deterministic rendering).
8. **Docs check in CI** - done: `npm run docs:check` verifies every relative
   Markdown link resolves and every document is listed in `docs/README.md`;
   the verify job runs it. A stale-claim pass is still manual.

## Invariants to keep

- No batch is committed until lint, typecheck, coverage and e2e all pass.
- A flake is quarantined with an owner and an expiry, never retried into green.
- Read a file (and any existing test) before writing or overwriting it.
- Probes are honest: they report, they do not assert a fantasy ecosystem.
