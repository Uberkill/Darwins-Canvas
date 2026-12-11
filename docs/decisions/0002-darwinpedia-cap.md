# ADR 0002: Cap the Darwinpedia, never delete silently

## Status
Accepted.

## Context
Saving creatures into the Darwinpedia grows IndexedDB without bound on
long-lived devices (sprites are the heavy part). An unbounded store eventually
hits quota and breaks saving - including the game save itself.

## Decision
A hard cap of 250 entries. Captures beyond it fail with a typed
`CollectionFullError`; nothing is deleted automatically. The modal shows the
count, a storage meter and a full banner so the player can curate.

## Consequences
- The player - not the code - decides what leaves the collection.
- The creation flow must handle `CollectionFullError` and explain it.
- Prevents the collection from starving the save database of quota.
