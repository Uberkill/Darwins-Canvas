# ADR 0007: In-flight state lives in the scratchpad

## Status
Accepted.

## Context
Several systems have short-lived state that references live creature objects:
work orders per worker, war parties and war clocks, trade clocks, the sheltered
set, a running experiment or lesson, and the last experiment outcome. Saving
them would churn the save schema, hold stale object references across reloads,
and let a half-finished job resume against creatures that no longer exist.
`WorldScratchpad` already exists for exactly this kind of data and is
documented as "NEVER serialized".

## Decision
In-flight state lives in `world.scratchpad` and is rebuilt from the world:
- `workOrders`, `warParties`, `warTimers`, `tradeTimers`, `shelteredIds`,
- `experiment`, `lastExperiment`, `lesson`.

`resetWorld` clears them; a test world starts without them and each system
creates its own map lazily. Nothing here is added to `SaveSlotData`.

## Consequences
- A reload drops in-flight jobs, war parties and experiments by design; the
  simulation re-derives the next second's work from structures and relations.
- New transient systems must add a `resetWorld` clear, or a stale reference
  could survive into another world.
- Durable facts (relations, devotion, powers, stockpiles, skills) must be
  promoted to the save explicitly - and then migrated.
