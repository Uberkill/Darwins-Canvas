# Roadmap - fun, interactive, educational

> A living product plan, not a promise list. The CHANGELOG records what shipped;
> this file records what to build next and why. Rewrite freely.

## Where the game stands

The loop is already strong: **draw a creature -> watch it live and evolve ->
collect it in the Darwinpedia -> run themed expeditions**. Recent work added
boss encounters, the Evolution Lab, family trees, ink-based stats, thicket
stealth and a live ink radar. The missing layer is not simulation depth - it is
**goals and explanation**: players can watch, but they are rarely told what to
try next or why something happened.

## Design principles

- **Kids** need immediate feedback, one clear next step, and spectacle.
- **Teens** need mastery, collection, challenge and something to share.
- **Adults** need depth, emergent stories, optimisation and real ideas.

Every feature below should serve at least two of those.

## Tier 1 - Now (high impact, low risk)

1. **Guided first session.** A three-step quest after onboarding: draw ->
   release -> feed -> watch a birth. Reward on completion. Teaches the loop
   without a wall of text.
2. **Goal chips on the HUD.** Three rotating objectives ("Feed 5 creatures",
   "Discover a new species", "Survive a drought"). Small, always visible,
   completable in a few minutes.
3. **"Why it died" post-mortem.** When a creature dies, a toast explains it from
   analytics: starvation, predation, old age, drowning. This is the single
   cheapest education win in the game.
4. **Food web panel.** In Stats: who eats whom, live counts, one line per
   species. Makes the ecosystem legible instead of just a graph.
5. **Darwinpedia species cards with real-world parallels.** Each archetype
   links to a real idea: carrying capacity, invasive species, keystone
   predators, island gigantism.
6. **Hall of Fame.** Legendary creatures (bosses, record lifespan, most kills)
   persist across saves with their story and family tree.
7. **Naming and dynasties.** Rename creatures; lineages get family names, so
   the journal reads like a saga instead of UUIDs.
8. **Shareable creature card.** Export a card PNG (postcard infrastructure
   already exists) for the Darwinpedia entry.

## Tier 2 - Next (medium effort)

9. **Research tree.** Spend RP on permanent unlocks: tools, habitats, decals,
   starting bonuses. Gives the existing rewards currency a destination.
10. **Predict-then-observe experiments.** The player picks a hypothesis
    ("removing carnivores will let herbivores boom"), changes one factor, and
    the game compares the outcome. Educational gold for teens and classrooms.
11. **Lesson mode.** Seeded scenario + short worksheet prompts + a shareable
    result summary. One teacher can run a whole class.
12. **God powers with costs.** Weather and disasters as deliberate, priced
    actions rather than background events.
13. **Achievements album.** Milestones exist; give them a home with set
    completion rewards.
14. **Streaks and a daily calendar.** Build on the Daily Terrarium.
15. **Accessibility pass.** Colour-blind-safe palette option, larger type mode,
    read-aloud labels, and a "simple words" mode for younger players.

## Tier 3 - Later (big bets)

16. **Story campaigns.** Named characters, goals and twists across chapters,
    reusing the expedition engine.
17. **Breeding lab.** Pick two creatures, see inherited traits, steer a lineage.
18. **Share codes for worlds and creatures.** Import/export already exists;
    make it a short code.
19. **Comparison and leaderboards.** Same seed, different runs - needs a small
    backend or static daily seed files.
20. **Classroom accounts.** Progress sync and teacher dashboards.

## Queued implementation notes (5, then 2, 3, 4)

- **5. Research tree.** The rewards back end already has `points`, `spent`,
  `unlocks`, `awarded` and an idempotent `purchase(id, cost)`
  (`features/rewards`). Add a `RESEARCH_NODES` config (id, tier, cost,
  prerequisite, effect key), a Research modal opened from the pause menu, and
  apply effects through the settings/rewards stores. Every node must do
  something real (a tool, a habitat, a decal, a starting bonus) - no dead
  unlocks.
- **2. Goal chips.** Generalize `FirstSteps` into a small goals store: a set of
  active goals with progress detectors (creature counts, births, deaths,
  discoveries), rotating when completed. Reuse the FirstSteps card styling and
  its localStorage persistence pattern.
- **3. "Why it died" post-mortem.** `world.analytics` already separates
  starvation, predation, old age and drowning; push a journal entry on death
  and render a toast with the cause and the creature's name.
- **4. Food web panel.** Add a tab to `StatsPanel` that derives one row per
  cluster (`diet x movement x size`) from `digestWorld`, with predator/prey
  links from diet and live counts. No new simulation data needed.

## How to choose

Ship Tier 1 items one at a time behind the existing test gate. Measure:

- time to first creature
- session length and return rate
- goal/challenge completion
- species discovered per save
- share actions

If a feature does not move one of those, cut it.
