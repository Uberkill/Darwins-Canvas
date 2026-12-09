# Changelog

All notable changes to Darwin's Canvas are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/).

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
