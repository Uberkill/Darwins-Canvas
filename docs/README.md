# Documentation map

One fact, one home. Every question has exactly one authoritative document; the
others point at it instead of copying it.

| Question | Authoritative document |
|---|---|
| What exists and how does it behave? | `design.md` |
| How is the code structured? | `architecture.md` |
| What shipped, and was it verified? | `CHANGELOG.md` |
| What are we building next? | `ROADMAP.md` (near term), `CIVILIZATION_ROADMAP.md` (the big arc) |
| How is it tested, and how good are the tests? | `QUALITY.md` |
| Why was a load-bearing choice made? | `decisions/` (ADRs) |
| Where does a fresh session pick up? | `walkthrough.md` (the guided tour), then `HANDOVER.md` (the snapshot) |
| What does the UI look and feel like? | `style-guide.md`, `UI_UX_AUDIT.md` |
| What is known to be wrong? | `AUDIT.md` |
| How does terrain work? | `TERRAIN_SYSTEM_ARCHITECTURE.md` |
| Older session snapshots | `handover-archive.md` |

## Maintenance rules

- **Living documents, not monuments.** `design.md`, `ROADMAP.md` and the
  civilization roadmap are rewritten freely as the game changes; a stale claim
  is a bug, not history.
- **`HANDOVER.md` is a snapshot, not a log.** It holds the current state and
  the newest session entries; older ones move to `handover-archive.md`.
- **Every batch ends with a CHANGELOG entry** carrying the verification numbers
  (lint, typecheck, tests, coverage, e2e). The CHANGELOG is the audit trail.
- **Load-bearing decisions become ADRs.** If a future agent could reasonably
  undo the choice without knowing why it was made, write it down in
  `decisions/` with Context / Decision / Consequences.
- **Derived state is documented as derived.** Claims, dynasties, chronicle
  chapters, clan pages and settlement stages are recomputed, never stored -
  see `decisions/0006`.
- **Transient state is documented as transient.** Anything in `scratchpad` is
  gone on reload by design - see `decisions/0007`.
- **Link check:** `cd web && npm run docs:check` verifies every relative link
  in the Markdown resolves. Run it after moving or renaming a document.
- **Probe claims are measured.** When a document says a starter world reaches
  City-state in about twelve minutes, that number comes from
  `civilization.simulation.test.ts` with `BALANCE_PROBES=1`, not from memory.
