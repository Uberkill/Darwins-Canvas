# Darwin's Canvas

Darwin's Canvas is a procedural ecosystem simulator where you can create, observe, and interact with a living digital terrarium. Built with React and HTML5 Canvas, it features a modular physics engine and highly optimized rendering.

## How to Play

1. **Create and Populate:** Use the Creation Lab to spawn creatures. You can mix herbivores, carnivores, and omnivores.
2. **Observe:** Track specific creatures as they roam, hunt for food, sleep, and level up dynamically. 
3. **Interact:** Drop food, heal them, lure them, grab them, or smite predators.
4. **Expeditions:** Try a seeded challenge run or the Daily Terrarium, and keep any world as a sandbox save.

## Core Technical Features

- **Modular Physics:** The simulation engine is broken down into isolated, single-responsibility modules (`NavigationSystem`, `LifeSystem`, etc.) for boids flocking, senescence (aging), and combat.
- **Save / Load System:** The entire `WorldState` serializes to IndexedDB save slots (journal and lineage included), with an autosave every 40 seconds and on page hide. Saves can be exported and imported as JSON files, and expedition worlds can be adopted into a slot.
- **Controls:** Mouse or pen for the terrarium and the drawing lab, keyboard shortcuts (`1`-`7` tools, `Space` pause), and touch gestures (tap, drag, pinch-to-zoom) on phones and tablets.
- **Weather & Ecosystem Dynamics:** Deterministic `RAIN` and `DROUGHT` cycles affect plant yields, an Immigration system prevents irreversible extinction spirals, and telegraphed Acts of God (meteor, plague, bloom, migration, cold snap) can hit the sandbox.
- **Story & Progress:** A capped event journal, a lineage registry, S-D biodiversity grading, milestones with a Trophy Shelf, Darwinpedia sets and a Research Point economy for cosmetic unlocks.
- **Directed Play:** Expeditions with declared win/fail rules, a seeded Daily Terrarium, best-score records and a Director that offers situational tips.
- **Procedural VFX & SFX:** Mathematical presentation-layer visuals (e.g. Pillar of Light drop animations) and Web Audio API synthesized sounds, with optional recorded SFX/BGM files under `public/audio`.
- **Bubbly Analytics UI:** A kid-friendly, highly saturated, top-middle-bottom dashboard tracks births, deaths, and calories over time, with a scrubbable graph and journal markers, without relying on generic emojis or dark glassmorphism.
