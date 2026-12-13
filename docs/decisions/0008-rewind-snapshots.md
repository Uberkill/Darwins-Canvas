# ADR 0008: Rewind snapshots the durable world, not the scratchpad

## Status
Accepted.

## Context
The timeline scrubber has to restore past states of a single mutable world
object. Its scratchpad mixes durable world state (the painted terrain and the
rules a scenario set) with in-flight work (war parties, work orders, the
experiment in flight, target locks that hold creature references). Deep
cloning the scratchpad verbatim would resurrect stale creature references and
half-finished jobs; cloning nothing would lose the terrain. Memory also
matters: a snapshot is a full copy of the world.

## Decision
A snapshot deep-clones `WorldState` except the scratchpad, then rebuilds the
scratchpad with only its durable fields: the terrain and its dimensions, and
the world rules (`immigrationDisabled`, `eventsDisabled`,
`scenarioSubjectId`). The spatial grid is recreated, never cloned. Everything
else is dropped and re-derived, exactly like a reload (ADR 0007). Snapshots
are capped by count (6) and by population (600 creatures), so a large world
cannot hold hundreds of megabytes.

## Consequences
- Rewinding drops in-flight jobs, war parties, experiments and lessons by
  design; the simulation re-derives the next second's work.
- Restoring replaces `worldRef.current` with a fresh object: code must read
  the world per tick and never cache it across ticks.
- A new durable scratchpad field must be added to `cloneScratchpad`, or it
  silently vanishes on rewind.
- UI references to the old world (the selected creature, tracking pins) can
  dangle; the selected creature is cleared on rewind.
- Very large worlds simply have no rewind buffer; the button explains itself
  with an empty scrubber.
