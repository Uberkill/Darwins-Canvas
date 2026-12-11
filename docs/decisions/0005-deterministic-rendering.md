# ADR 0005: Deterministic rendering

## Status
Accepted.

## Context
The simulation is seeded and reproducible, and fuzz/soak tests compare runs.
`Math.random` in the render path (shake, particles, wobble) would make visual
output - and any snapshot-based test - irreproducible.

## Decision
The render path never calls `Math.random`. Effects use deterministic math over
time (`Math.sin`/`Math.cos` of age or totalTime), and the engine's seeded
`random()` for values that must vary between runs. `prefers-reduced-motion`
disables UI-chrome animation, shake and flashes.

## Consequences
- Golden-master and visual tests are possible at all.
- Effects are reproducible during replays and debugging.
- New visual effects must take a time/seed input, not randomness.
