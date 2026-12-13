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
2. **Goal chips on the HUD.** ~~Three rotating objectives...~~ Shipped: a
   goals store with three active goals, progress detectors and rotation.
3. **"Why it died" post-mortem.** ~~A toast explains each death...~~ Shipped:
   cause toasts read from the journal, with drowning now attributed.
4. **Food web panel.** ~~Who eats whom, live counts, one line per species.~~
   Shipped: a Food Web tab in Ecosystem Analytics.
5. **Darwinpedia species cards with real-world parallels.** ~~Each archetype
   links to a real idea: carrying capacity, invasive species, keystone
   predators, island gigantism.~~ Shipped: a Species view in the Darwinpedia
   with 27 archetype cards, revealed as they are collected.
6. **Hall of Fame.** ~~Legendary creatures (bosses, record lifespan, most
   kills) persist across saves with their story and family tree.~~ Shipped: a
   ranked cross-world registry in the Darwinpedia's Legends view (epitaph and
   traits; the full family tree is still open).
7. **Naming and dynasties.** ~~Rename creatures; lineages get family names, so
   the journal reads like a saga instead of UUIDs.~~ Shipped: rename from the
   creature inspector, and a derived House name per lineage (journal prose is
   still open).
8. **Shareable creature card.** ~~Export a card PNG (postcard infrastructure
   already exists) for the Darwinpedia entry.~~ Shipped: a Share button renders
   a 600x800 portrait card and opens the share sheet or a download.

## Tier 2 - Next (medium effort)

9. **Research tree.** ~~Spend RP on permanent unlocks: tools, habitats, decals,
   starting bonuses.~~ Shipped: 8 nodes over 3 tiers in the pause menu.
10. **Predict-then-observe experiments.** ~~The player picks a hypothesis
    ("removing carnivores will let herbivores boom"), changes one factor, and
    the game compares the outcome. Educational gold for teens and classrooms.~~
    Shipped: three hypotheses in the pause menu, one treatment each, judged
    after a minute with an honest right/wrong verdict.
11. **Lesson mode.** ~~Seeded scenario + short worksheet prompts + a shareable
    result summary. One teacher can run a whole class.~~ Partly shipped: a
    guided three-step lesson with player predictions, a copyable summary and a
    class-wide seed printed in it; a fully seeded starting world and class
    sharing are open.
12. **God powers with costs.** Weather and disasters as deliberate, priced
    actions rather than background events.
13. **Achievements album.** ~~Milestones exist; give them a home with set
    completion rewards.~~ Shipped: the trophy shelf opens into an album, and
    completing it pays a one-time bonus.
14. **Streaks and a daily calendar.** ~~Build on the Daily Terrarium.~~
    Shipped: a persisted day streak with a best, and a 28-day calendar in the
    Expeditions picker.
15. **Accessibility pass.** ~~Colour-blind-safe palette option, larger type
    mode, read-aloud labels, and a "simple words" mode for younger players.~~
    Partly shipped: Large Text, High Contrast, Reduced Motion, a
    colour-blind-safe diet palette, read-aloud labels and a Simple Words
    setting that plain-languages the Powers and diplomacy panels; converting
    the rest of the copy is open.

## Tier 3 - Later (big bets)

> The civilization arc below has a full design in
> `docs/CIVILIZATION_ROADMAP.md` (clans, settlements, knowledge, faith,
> diplomacy, the chronicle and the phased plan).

16. **Story campaigns.** ~~Named characters, goals and twists across chapters,
    reusing the expedition engine.~~ Partly shipped: "The First People", a
    three-chapter campaign with locked progression and outros. Named recurring
    characters and twists are still open.
17. **Breeding lab.** ~~Pick two creatures, see inherited traits, steer a
    lineage.~~ Shipped: a Breeding Lab tab with a stat/meme preview and a real
    birth; cross-diet hybrids and long-term lineage steering are open.
18. **Share codes for worlds and creatures.** ~~Import/export already exists;
    make it a short code.~~ Shipped: pasteable, optionally compressed world
    codes in the pause menu and creature codes in the Darwinpedia.
19. **Comparison and leaderboards.** Same seed, different runs - needs a small
    backend or static daily seed files.
20. **Classroom accounts.** Progress sync and teacher dashboards.

## Tier 4 - The civilization era (see `docs/CIVILIZATION_ROADMAP.md`)

21. **Clans and culture.** Clan identity from lineage, named clans, roles,
    and knowledge as memes that spread by teaching - and can be lost.
22. **Settlements.** Structures (nest, hut, granary, farm, mine, wall,
    shrine), resources, carry capacity and a work AI.
23. **Civilization stages.** Camp to city-state, gated by population,
    structures, knowledge and prestige, with a settlement HUD.
24. **Faith and the player.** Devotion from creature experience, Faith/Fear
    currencies, and priced god powers.
25. **Diplomacy and war.** Territory, relations, raids, alliances and peace.
26. **The chronicle.** ~~Journal chapters, clan pages, the Hall of Fame and a
    shareable saga postcard.~~ Shipped: chapters and clan pages in the pause
    menu, the Hall of Fame, and the latest chapter captioned on the postcard.

## Queued implementation notes

The queue is empty: the research tree, goal chips, death post-mortems and the
food web panel all shipped (see `CHANGELOG.md`). Next pick from Tier 1's
remaining items (6-8) or Tier 2.

## How to choose

Ship Tier 1 items one at a time behind the existing test gate. Measure:

- time to first creature
- session length and return rate
- goal/challenge completion
- species discovered per save
- share actions

If a feature does not move one of those, cut it.
