# ADR 0001: One running tab at a time

## Status
Accepted.

## Context
The game runs a requestAnimationFrame simulation and autosaves to IndexedDB.
Two open tabs would run the same world twice and write the same save slot
concurrently, corrupting the last write.

## Decision
A Web Lock is held while a world runs. A second tab pauses, stops autosaving
and shows a take-over/title overlay instead of running silently.

## Consequences
- Only one tab mutates a world at a time; the other offers to take over.
- Browsers without Web Locks fall back to running normally (single tab).
- Covered by `useSingleTabWriter` unit tests; the take-over flow by e2e.
