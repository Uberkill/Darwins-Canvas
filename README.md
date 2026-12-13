# Darwin's Canvas

Darwin's Canvas is a 2.5D ecosystem simulation built with React and HTML5 Canvas. It features a custom physics engine and procedural map generation.

## How to Play

1. **World Setup:** Press "Play" to enter the World Setup mode. Paint terrain types or invoke procedural generation (Pangaea, Archipelago).
2. **Onboarding:** First-time players receive an interactive tutorial overlay.
3. **Creation:** Draw creatures in the Creation Lab, selecting their diet, movement type, and base stats.
4. **Observation:** Pin up to 3 creatures to the Active Research HUD to track their vitals in real-time.
5. **Interaction:** Use God Tools (Smite, Feed, Grab) to manipulate the ecosystem.
6. **Collection:** Save creatures to the Darwinpedia to record their statistics and spawn them in future sessions.
7. **Story & Progression:** Every kill, extinction, migration and milestone is written to the Field Journal, creatures carry their lineage, and unlocks feed a Research Point economy.
8. **Expeditions:** Take on seeded challenge runs (Drought Watch, Apex, Balance) or the Daily Terrarium, then keep any run as a sandbox save.

## Core Technical Features

- **Procedural 2.5D Diorama:** Rendered in isometric 2.5D with depth fog, lighting cycles, and `simplex-noise` driven map generation.
- **Modular Physics Engine:** The simulation is divided into core systems (`NavigationSystem`, `LifeSystem`, etc.) for boids flocking, senescence, and combat, utilizing a SpatialGrid for O(1) grid performance.
- **Save / Load / Collect:** The `WorldState` serializes to IndexedDB save slots (with JSON export/import for backups), including the event journal and lineage registry, while the `Darwinpedia` catalogs saved creatures and their generated lore in its own IndexedDB.
- **Desktop & Touch Controls:** Mouse, pen, keyboard shortcuts (1-9 tools, Space pause) and touch gestures (tap, pan, pinch-to-zoom), with a responsive layout for phones and tablets.
- **Weather & Ecosystem Dynamics:** Deterministic `RAIN` and `DROUGHT` cycles affect plant yields, while an Immigration system prevents irreversible extinction, and telegraphed Acts of God (meteor, plague, bloom, migration, cold snap) shake up the sandbox.
- **Directed Play:** Expeditions with win/fail rules, a seeded Daily Terrarium and best-score records, plus a Director that surfaces situational tips.
- **Progression:** S-D biodiversity grading, milestones with a Trophy Shelf, Darwinpedia completion sets, rotating goals, and a Research tree that spends Research Points on real unlocks (tools, decals, starting bonuses, a fourth research pin).
- **Clans & Civilizations:** creatures inherit named, coloured clans, discover knowledge as memes that spread by teaching and can be lost, and grow settlements from camp to city-state (nest, farm, mine, hut, granary, wall, shrine) through a gather/haul/build work AI with a clan stockpile and visible territory.
- **Diplomacy & War:** persisted pairwise clan relations moved by mating, kills, raids and trade; alliances that swap materials and memes and get dragged into each other's wars; war parties that siege enemy nests until exhaustion forces peace.
- **Skills & Roles:** creatures learn by doing - builder, miner, forager, guard, farmer, healer, shaman - specialise over generations, and their roles steer what they do next.
- **Devotion & Powers:** faith from kindness and shrine offerings, fear from smites, spent on the Bless and Dread god tools and a permanent Faith/Fear Powers tree.
- **The Chronicle:** journal chapters, consolidated clan pages and the Hall of Fame turn a world's history into readable story.
- **Sharing & Accessibility:** world and creature share codes, a shareable creature card, and Large Text, High Contrast, Reduced Motion, Colour-Blind Safe and Read Aloud settings.
- **Presentation Layer:** Mathematical VFX offsets and Web Audio API synthesized sounds, with optional recorded SFX/BGM files under `public/audio`.
- **Analytics & Tracking:** Tracks ecosystem data at exactly 1Hz and supports real-time HUD pinning for up to 3 individual creatures.

## Testing & Automation

Run the UI visual audit suite via Playwright to verify layout integrity across all interactive modals. Start the dev server in one terminal (Vite is pinned to port 5180 by `web/vite.config.ts`) and the audit in another:
```bash
npm run dev
npm run audit:ui
```

From `web/`, the rest of the gate:
```bash
npm test              # unit tests
npm run test:coverage # unit tests with the whole-tree coverage gate
npm run test:e2e      # Playwright across desktop, phone and tablet
npm run docs:check    # Markdown links resolve and every doc is in the map
```

Diagnostic simulation probes (balance, soak, civilization) are skipped by default; run them with `BALANCE_PROBES=1 npm test`.
