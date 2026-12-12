# UI/UX Audit - December 2026

> A dated snapshot, like `docs/AUDIT.md`. It records what was measured, what is
> healthy, what drifts, and the recommended order of work. Numbers are as
> measured on 2026-12-12 against `main`.

## Scope and method

Two passes over the whole UI:

1. **Static token analysis** - every `.css` and `.tsx` file under `web/src` was
   scanned for custom-property definitions and uses, colour literals, font
   sizes, border radii, z-index values and media queries.
2. **Live sweep** - the running app was inspected in a browser at 1936x1264
   (DPR 1.5) on these screens: title, creation lab, terrarium HUD, pause menu
   (main, settings, journal), stats panel, Darwinpedia and the field guide. For
   each screen: computed font sizes, border radii, interactive targets under
   44px, and elements overflowing the viewport outside a scroll container.

## What is healthy

The foundation is real, and several commonly-missing pieces are already there:

- Design tokens for the palette, radii, a 4px spacing scale, shadows and fonts.
- A global `:focus-visible` ring (3px `--color-primary`, 2px offset).
- A global `prefers-reduced-motion` block that stops UI chrome animation while
  leaving the terrarium canvas alone.
- A 44px touch-target floor under `pointer: coarse`, plus the 16px input-font
  floor that stops iOS Safari zooming on focus.
- Safe-area insets on the HUD (`max(24px, env(safe-area-inset-*))`).
- No viewport clipping: every overflow found live sits inside a scrollable
  container.

## Findings

### P1 - No type scale, and three font tokens are undefined

There is no typographic scale. Across the CSS: **48 distinct font-size
values**, mixing px and rem, plus 15 more in TSX inline styles. The top values:

| Count | Value | Count | Value |
|---|---|---|---|
| 23 | `14px` | 13 | `12px` |
| 17 | `13px` | 9 | `0.75rem` (12px) |
| 14 | `0.85rem` (13.6px) | 8 | `11px` |
| 13 | `16px` | 8 | `0.8rem` (12.8px) |

Four different sizes all mean "small body text" (12 / 12.8 / 13 / 13.6), and
four more mean "body" (14 / 14.4 / 16). The live sweep shows the cost: the
Darwinpedia renders **16 distinct sizes at once** (8, 9, 10, 12, 12.8, 13, 14,
14.4, 16, 17, 18, 19.2, 20, 32, 40px), and the pause menu's settings tab adds
fractional values (13.33, 15.2, 17.6px) from rem maths.

The smallest labels are 8-9px: the ink-radar legend (8px), colour costs (9px),
flyout costs and radar axis labels (10px). 8px is below any comfortable
legibility floor.

Separately, three font family tokens are **used but never defined**:

| Token | Uses | Where |
|---|---|---|
| `--font-heading` | 29 | almost every modal and heading |
| `--font-main` | 6 | `ConfirmModal`, `WorldSetupModal` |
| `--font-ui` | 4 | `JournalPanel`, `OnboardingModal`, `PauseMenuModal` |

Only Nunito (500/700/800/900) is actually loaded, so all three silently resolve
to the inherited body font. `--shadow-btn-red` is also used once in
`CreatureInspector.css` and never defined, so that button loses its hard shadow.

**Recommendation:** adopt one rem scale (`--text-2xs` 10px up to `--text-3xl`
40px, now defined in `index.css`), collapse the 12/13/14 cluster to 12 and 14,
floor labels at 10px, and convert px to rem as files are touched.

### P2 - Colour drift from the palette

56 hex literals in CSS sit outside the token palette. Most are legitimate
one-offs (map-type colours, confetti, rarity tints, the palette swatches
themselves), but several are near-duplicates of existing tokens:

| Literal | Where | Nearest token |
|---|---|---|
| `#E07070` (9x) | `ActiveResearchHUD` | `--color-danger` `#E05555` |
| `#F2C14E`, `#FACC15` | `BossHUD`, `UpdatePrompt` | `--color-tertiary` `#FFC837` |
| `#2B1E1A` | `BossHUD` | `--color-text` `#4A3B32` |
| `#FFF6E5` | `BossHUD` | `--color-bg-base` |
| `#E2DDD5` | `ActiveResearchHUD` | `--color-border` |
| `#8F7B6E`, `#9A9289`, `#7A6F68` | `Badge`, `index.css`, `TitleScreen` | `--color-text-muted` |
| `#C25555`, `#E74C3C`, `#C0392B` | `index.css`, `ConfirmModal` | `--color-danger` / `-shadow` |
| `#DFD9CF`, `#E8E4DC`, `#F4F0EA` | `ConfirmModal`, `WorldSetupModal` | `--color-border` |

The confirm dialog is the clearest case: it is a core component built on a
parallel palette (`#E74C3C`/`#C0392B`) and a parallel token vocabulary
(`--font-main`, `--radius-lg, 24px`).

### P2 - Radius drift

`--radius-full` exists, but `9999px` (23 live uses) and `999px` (5) are written
by hand, and `16px` (5), `24px` (6), `40px` (2), `14px`, `10px`, `8px` appear ad
hoc. Two fallbacks actively disagree with the tokens: `var(--radius-lg, 24px)`
in `ConfirmModal.css` and `WorldSetupModal.css`, while `--radius-lg` is 32px -
if the token were ever missing the shape would silently change.

### P2 - No z-index scale

24 distinct values are in use: `0, 1, 4, 5, 6, 8, 9, 10, 20, 40, 50, 70, 80,
90, 100, 200, 300, 320, 1000, 9000, 9100, 9999, 10000, 999999`. The ladder only
exists implicitly, the two evolution modals are 100 apart (`9000`/`9100`), and
the confirm dialog uses the escape hatch `999999`. **Recommendation:** name the
layers (hud, banner, modal, overlay, blocking, confirm) as tokens and migrate
file by file.

### P3 - Breakpoint sprawl

Width breakpoints are dominated by `768px` (10 uses) with one-offs at 640, 720,
850 and 1024; height breakpoints are dominated by `500px` landscape (16 uses)
with one-offs at 360 and 380. The landscape-phone tuning is deliberate and
well tested - the one-offs should be justified or folded into the two main
breakpoints.

### P3 - Component consistency

- `BossHUD` reuses the `director-pop` keyframes defined in
  `DirectorPrompt.css` - a cross-feature animation dependency.
- `ActiveResearchHUD` has `border: 3px solid white` on a white panel (an
  invisible border) and a fixed 220px width (180px / 168px at breakpoints).
- `EvolutionModal` and `LineageTreeModal` duplicate the same backdrop colour
  and padding.
- Desktop icon buttons are 30-36px (zoom, part controls, dismiss). Acceptable
  with a mouse, but several are not in the touch-floor selector list.
- The settings sliders measure 264x6 on desktop; the `pointer: coarse` floor
  makes them 44px on touch, but the mouse target could be taller.

### P3 - Token housekeeping

`--color-danger-shadow`, `--space-2xl` and `--space-xs` are defined but never
used. `--ui-scale` is used in CSS but injected at runtime by `App`, which is
correct and should stay documented.

## Per-screen summary (live, 1936x1264)

| Screen | Distinct font sizes | Radii | Targets under 44px |
|---|---|---|---|
| Creation lab | 10 | 7 | 5 |
| Terrarium HUD | 11 | - | 2 (zoom 36px) |
| Pause - main | 11 | - | 6 |
| Pause - settings | 13 (incl. fractional) | - | 13 |
| Pause - journal | 14 | - | 10 |
| Stats panel | 13 | - | 7 |
| Darwinpedia | 15-16 | - | 7 |
| Field guide | 13 | - | 10 |

No element was clipped by the viewport on any screen.

## Fixed in this pass

- Defined the missing `--font-heading`, a `--text-*` scale and
  `--shadow-btn-red`; replaced the `--font-main` / `--font-ui` aliases.
- Normalized `ConfirmModal`, `BossHUD` and `ActiveResearchHUD` onto the palette
  and radius tokens.
- Raised the ink-radar legend from 8px to 10px.
- Corrected radius fallbacks that contradicted the tokens.

## Recommended next passes

1. Migrate font sizes file by file onto the `--text-*` scale (start with the
   screens audited above), collapsing the 12/13/14 cluster.
2. Name the z-index layers and migrate the modals.
3. Move the shared `director-pop` keyframes into `index.css` (or a shared
   animations file).
4. Pull the repeated modal backdrop/panel recipe into shared classes.
5. Re-run this audit after each pass; the static scan is reproducible with
   plain `grep`/Node and the live sweep with the browser tooling.
