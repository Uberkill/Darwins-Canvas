# ADR 0006: Derived state is never stored

## Status
Accepted.

## Context
The civilization layer keeps producing information that *could* be saved: a
settlement's stage, a creature's dynasty, territory claims, chronicle chapters,
clan pages, which species the player has collected. Every stored duplicate is a
second source of truth that can disagree with the first - and save-schema churn
has been named the biggest risk of the civilization arc. A stored stage would
also need a migration every time the ladder changes.

## Decision
Anything computable from the world is computed on read and never persisted:
- settlement stage (`settlementStage`),
- territory claims (`settlementClaims`),
- dynasties (`getDynasty`),
- chronicle chapters and clan pages (`buildChronicle`, `buildClanPages`),
- species ownership in the Darwinpedia (`speciesKey` over the collection),
- creature roles and skill levels (from skill XP).

The read happens at 1 Hz in HUD panels, never per creature per frame.

## Consequences
- These views can never drift from the world.
- They must stay cheap and pure; heavy work belongs behind a cap or a cache.
- Changing a ladder or formula is free of migrations - but old screenshots and
  docs may describe a different result.
- If a derived view ever becomes expensive, cache it in the scratchpad
  (transient), never in the save.
