# Game Design & Mechanics

Darwin's Canvas is a digital terrarium simulation focusing on observation and ecosystem mechanics. Players can interact by creating life and observing the environment, or intervene through specific God Tools.

## Core Game Loop
1. **World Setup:** Players initialize the map using the World Builder. Paint terrain types (Water, Grass, Dirt, Rock) using an interactive brush, or invoke Procedural Generation algorithms (Pangaea, Archipelago, Great Lakes). A new sandbox is then seeded with a small living cast (5 creatures across all diets, 24 plants) so the terrarium is alive from the first second.
2. **Creation:** User draws a shape on a canvas and selects three traits: Size, Diet, and Movement.
3. **Release:** The creature is spawned into the world.
4. **Observation:** The creature lives, eats, starves, mates, and dies automatically based on its AI (boids + environment rules).

### World Builder Safeties & UI
Because the game engine runs at 60 FPS, all Map Generation and Painting occurs in a detached **Draft Buffer**. The game engine does not calculate physical collisions for the new terrain until the user explicitly clicks **"Apply Changes"**.
If a user is procedurally generating a massive map, the UI invokes a race-condition lock preventing them from painting, and implements an `AbortController` to safely kill the generator if the window is resized mid-calculation.

## Controls
### Time
- The time controls offer pause/resume, 0.25x slow motion, 1x, 2x and 10x. Resuming returns to the last chosen speed; slow motion is hidden on short landscape phones where the HUD has no room for it.

### Rewind
- The rewind button in the time controls opens a scrubber over the last 30 seconds (a snapshot every 5 seconds, at most 6). Dragging restores a past world and pauses; the status reads the selected snapshot's world time (m:ss) and how long ago it was, and a hint warns that resuming drops the abandoned future. "Resume from here" continues from that point. In-flight work, war parties and experiments are not restored - they are re-derived, exactly like a reload (see `decisions/0008`). Worlds over 600 creatures skip the buffer to bound memory.

### Photo mode
- The camera button in the terrarium header (or the pause menu's Photo button) hides the HUD, pauses the world and disarms the active god tool for a clean shot. A caption field names the image (default: the save name), Capture composites it through the postcard pipeline, and Escape or Exit returns to the game - resuming the previous speed only if it was running.

### Pause menu
- Two-level navigation: Menu (resume, save, share code, postcard/photo, quit), Journal, World (Clans, Settlements, Chronicle), Progress (Research, Powers), Lab (Experiments, Breeding) and Settings. Groups with several panels show a sub-strip and remember the last one you opened.

### Keyboard
- `1`-`9`: select god tools in toolbar order (Pointer, Grab, Smite, Heal, Feed, Lure, Clone, Thicket, Bloom - the last needs research)
- `Space`: pause or resume the simulation (resumes at the previous speed)
- `M`: open the World Map
- `WASD` / arrow keys: pan the camera
### Touch
- Tap: select a creature or apply the active god tool
- Drag: pan the camera
- Pinch: zoom (the midpoint of the two fingers pans)

## Environment Mechanics

### Diets & The Food Chain
- **Herbivores:** Eat plants. They wander until they detect a plant, then seek it.
- **Carnivores:** Eat Herbivores and Scavengers. They hunt active prey.
- **Scavengers/Omnivores:** Eat plants primarily, but will eat dead organic matter if starving.

### Hunger & Starvation
- Hunger drains continuously on every tick.
- `hungerDrainRate` (derived from size, speed, sight, health and damage) determines the drain rate. Larger, faster creatures burn more energy.
- When `hunger <= 0`, the creature dies and drops `meat` (food for scavengers).

### Terrain & Water
- Water slows Crawlers and Pacers and drowns them at 5 DPS; Hoppers are unaffected.
- Creatures that end up in water steer for the nearest shore (`terrainQuery.findLandDirection`, up to 12 cells away) instead of wandering until they drown. While drowning they recover stamina slowly instead of draining it in FLEE, so the swim itself is survivable.
- Non-hoppers never target prey, food or a lure whose straight path crosses water (`terrainQuery.isPathBlockedByWater`), and drop food memories that become unreachable - otherwise they wade in after it, get turned around by the water escape and loop at the shoreline until exhausted.
- Grass slowly restores hunger and rock costs extra (habitat pressure) - see World Drama.

### Creature AI
- Layered priority steering (subsumption-style), not a behavior tree: `perception.ts` sees (flee > hunt > scavenge > forage > lure), `targeting.ts` remembers (commitment, food memory), and `creatureState.ts` is the single owner of behavior/mood/intent via a priority table (`FLEE > COURT > SLEEP > FORAGE > CARE > WANDER`) with hysteresis. `NavigationSystem` turns the result into forces (goal first, separation capped at half the budget when a goal exists, then herding and walls), and `movement.ts` applies locomotion.
- Target commitment: hunts and escapes stay locked on a creature for 1-1.5 seconds (hysteresis) instead of re-deciding every tick.
- Food memory: a hungry creature heads to the last seen food for up to 10 seconds; sight grows up to 50% below 50 hunger.
- `LifeSystem` owns sleeping and metabolism; a creature only eats when the meal is useful (hunger < 95).

### Social Behaviour
- **Courtship:** two eligible adults (fed, adult, off cooldown, not sharing an ancestor within two generations) dance around each other for 3 seconds, then produce one baby with stats blended from both parents. Both parents pay hunger and get a cooldown; a HEART effect marks the birth. A creature without a partner still buds.
- **Alarm calls:** a creature that spots a predator raises the panic of same-diet creatures within 150 px.
- **Moods:** JOY while eating, LOVE while courting, GRIEF for 10 seconds after a mated partner dies.
- **Bonds:** a pair that births together stays bonded (`bondId`), prefers each other for the next mating and reunites from up to 500 px. The bond persists in saves; a partner's death clears it.
- **Parental care:** new parents follow their newborn for 20 seconds when idle (`CARING`) and do not sleep while caring.
- **Speech bubbles:** notable intents render above up to six creatures at once.

## Environmental Systems

### Weather Cycles
The environment transitions through three deterministic weather states:
- **CLEAR:** Standard plant generation.
- **RAIN:** Rapid plant generation.
- **DROUGHT:** Little to no plant generation.
A rain brought by the player (a priced divine act) overrides the cycle for 30 seconds.

### Immigration (Anti-Extinction)
To prevent irreversible environment collapse, when a species (Herbivore, Carnivore, Omnivore) population drops to exactly `0`, the system checks every `60` seconds. Each rescue is exactly one founding pair, never a horde - a bigger wave overshoots the carrying capacity and the ensuing predator boom crashes the ecosystem. Herbivores arrive when carnivores are at most 3, carnivores when at least 3 herbivores exist as prey, and omnivores when carnivores are at most 5. A rescued diet then sits on a `120`-second cooldown, so repeated extinctions cannot flood the world. The system uses an IndexedDB async queue to load Darwinpedia assets without blocking the main physics thread.

### 2.5D World Constraints
The entire world operates on a flat Cartesian plane for physics collisions, but is rendered in 2.5D via the **Camera Tilt** (usually `0.4` ratio). All visual effects—such as Z-axis elevation for Hoppers, shadow rendering offsets, wobble, and breathing—are calculated via pure stateless math functions. Visuals **never** mutate the underlying physics grid.

## God Tools (Player Intervention)
The player possesses interactive tools to influence the simulation:
- **Smite:** Strike a creature with lightning to deal heavy damage and trigger fear behaviors.
- **Feed:** Spawn plant matter at a specific coordinate to assist starving creatures.
- **Grab:** Physically relocate a creature to a new coordinate coordinate.

## Evolution & Genetics
When a creature eats enough food, it builds up `reproduction reserve`. Once the reserve hits 100, it undergoes asexual reproduction.

### Inheritance & Mutation
- The offspring inherits the parent's base traits (size, diet, movement type) and visual `drawingData`.
- **Stat Mutations:** Speed, vision radius, and metabolic efficiency can fluctuate up or down by small percentages.
- **Hue Shift:** The offspring's visual color shifts slightly to represent its genetic lineage.

### Breeding Lab
- The pause-menu Breeding Lab (`engine/breeding.ts`) lets the player pick two living creatures and reads the expected child: the average of both parents' stats, the generation to come, the union of their memes and the blended hue. The real birth still runs through `spawnBaby`, so it can mutate by up to 5% - the preview is an expectation, not a promise.
- Pairs must be adults of the same diet and not close kin; breeding costs both parents hunger and health. Cross-diet hybrids are still open.

## System Analytics & Tracking
- The game tracks historical data (Populations, Births, Starvations, Kills, Calories) at exactly 1Hz.
- Data is strictly capped at a 1-hour rolling window (3,600 data points) to guarantee save-file stability.
- **Active Research HUD:** Players can pin up to 3 creatures to track their real-time vitals. If a tracked creature dies, the tracking slot is automatically cleared (Ghost Eviction).

## Accessibility
- Three persisted settings apply classes at the app root: **Large Text** scales the type tokens, **High Contrast** darkens muted text and borders, and **Reduced Motion** disables transitions and the drifting background. The UI scale remains separate.
- **Colour-Blind Safe** swaps the semantic diet palette (green/pink/purple) for blue/orange/violet wherever diet colour is drawn, starting with the world map dots and legend (`utils/palette.ts`). Clan and drawing colours are identity, not semantics, and stay as they are.
- **Read Aloud** speaks the label of the hovered or focused control (aria-label first, then visible text, capped at 120 characters) through the browser's speech synthesis; it stays silent where that API is missing.
- **Simple Words** swaps jargon for plain phrases in the converted surfaces (today the Powers tab and its divine acts, and the clan diplomacy panel): descriptions, actions and stance names each have a plain-language variant (`utils/plainCopy.ts`). More copy converts as it is touched.

## Darwinpedia Collection
Players can save individual creatures to a persistent catalog:
- **Lore Generation:** Saving a creature generates a deterministic backstory based on its lifetime statistics (e.g., kills, food eaten).
- **Spawning:** Saved creatures can be spawned back into any terrarium state.
- **Species cards:** a header toggle switches the catalog to the species shelf - all 27 diet/movement/size archetypes (`speciesCards.ts`), each with a readable name and a real-world ecological parallel (carrying capacity, keystone predators, island gigantism...). Only collected archetypes are revealed; the rest stay locked.
- **Hall of Fame:** every death passes `flushDeadEntities`, which records legendary creatures (5+ kills, 200+ seconds old or level 5+) into a capped, ranked localStorage registry (`features/hallOfFame`). It survives every world and save slot; the Legends view shows rank, name, traits, clan, lifetime stats and epitaph.
- **Share card:** a selected entry exports a 600x800 PNG card (`utils/creatureCard.ts`) with its portrait, traits, lifetime stats, insight and epitaph, then hands it to the share sheet or a download through the postcard pipeline.
- **Creature codes:** any entry can be exported as pasteable text and imported into an empty Darwinpedia (`utils/creatureCode.ts`, the same codec as worlds). Imported text is validated field by field - unknown diets, movements or sizes are rejected, malformed decals are dropped - before anything reaches the collection database.
- **Search & sort:** the creatures catalog filters by name and sorts by catalog number, newest save, or A-Z (`features/collection/catalogFilter.ts`); the sort and search are view-only and never reorder the stored collection.

## Story & Lineage

### Lineage Registry
- Every creature is registered when it enters the world (`lineage.ts`), capped at 500 recent nodes.
- Nodes store parent, generation, diet, movement, size and birth/death time.
- The inspector shows the ancestry chain (up to 6 generations) and the count of living descendants.
- Dynasties are derived, never stored: a creature's house is `House <earliest recorded ancestor>`, shown as a chip in the inspector. Renaming from the inspector updates both the living creature and its lineage node, so later journal lines use the new name.

### Clans
- The cultural layer above lineage (`clans.ts`): a capped registry of named, coloured clans persisted with saves. A creature inherits its parent's clan, joins the nearest clan in range (same diet preferred), or founds a new one; members are counted from the living world.
- A starter world opens with one founding clan per diet. Clans with no members are marked extinct once (journal line) and kept as history. The Clans tab in the pause menu lists living clans by size, faded ones after; colour rings mark creatures when zoomed in.
- **Schisms:** a living clan over 16 members splits at the next 1 Hz tick - the members farthest from the clan's heart found a daughter clan that inherits half the knowledge, half the culture and half the stockpile, and starts friendly with its parent (+35 relation). Diversity renews itself instead of one clan swallowing the world (a 20-minute probe holds 9-19 living clans).
- **Traditions:** every clan is founded with a temperament - Peaceful, War-like, Traders or Devout - shown as a chip in the Clans tab. Peaceful clans let grudges fade twice as fast and keep friendships decay-resistant; War-like clans wear relations down twice as fast near their borders; Traders exchange stock before a friendship exists. Old saves get a stable tradition from the clan id on load.
- **Relations** between clans (`relations.ts`, persisted): one record per pair, -100..100. Cross-clan mating warms a pair, kills and raids cool it, neighboring settlements rub each other the wrong way, old grudges fade faster than friendships, and when two fully allied clans mate the child founds a fresh clan. War (-50 or below) closes borders: no courtship across enemy clans. The Clans tab shows each clan's three strongest ties.
- **Divine diplomacy:** the Clans tab spends the devotion pool to steer a pair (`engine/diplomacy.ts`): Gift (+15 relation, 10 faith), Incite (-20 relation, 10 fear) and, during a war, Peace (15 faith, sets the uneasy-peace value and drops the war clock). The panel lists living pairs, wars first, capped at 8, and each intervention is written to the journal as a player action.
- **Trade:** friendly settlements within 900px balance their stockpiles every 10 seconds (two units per resource for allies), and allies stop suffering border friction - diplomacy has an economic payoff. Allied trade also carries ideas: each direction can pass one meme the teacher clan still holds to a member of the student clan.
- **Culture as memes:** creatures carry knowledge ids (Foraging, Kinship, Hunting, Mourning, Fire). Culture points from meals, kills, births and deaths unlock the next idea for the clan; ideas spread by teaching within 250px and by inheritance from both parents. If the last holder dies before teaching, the idea is lost - a dark age the journal records. Each meme changes the world for whoever carries it: Foraging +15% plant energy, Hunting +15% combat damage, Kinship stops clanmates fighting, Mourning leaves a second carrion, and Fire keeps night sight from dropping below 0.9.

### Structures & Work
- Structures render in the shared 2.5D depth pass. Ground shapes (the nest's rings, a farm plot) keep the camera-tilt squash, while upright buildings (hut, mine, granary, wall, shrine) undo it before drawing their bodies - otherwise a house renders at 40% of its height.
- Settlements are `world.structures` (persisted, validated, depth-sorted with the other entities): a clan builds in a fixed order (nest, farm, mine, hut, granary, wall, shrine), fed adults gather wood from plants and stone from rock (mining turns the cell to dirt), haul it to the site and build. The crew starts at three and gains one per finished structure, capped at eight; only the assigned crew keeps a site order.
- Rock feeds three stone per cell, a mine is sited beside its stone, and a starter world seeds rock patches - a fresh sandbox can actually reach the stone tiers.
- **Carry capacity by size** (SMALL 1, MEDIUM 3, LARGE 8): a worker keeps harvesting until its load is full, then hauls the whole load in one trip. A mature plant yields 2 lumber, a sprout 1. Size finally matters outside combat.
- **The clan stockpile** (`Clan.stockpile`, persisted): the finished nest is the depot. Surplus deliveries bank there, construction loads from it before sending anyone into the wild, and the Clans tab shows wood and stone beside the next building. Building therefore competes with feeding: every unit of lumber is a plant a herbivore could have eaten.
- Finished structures act every second: the nest anchors the clan and is the newborn spawn point, farms grow food (cap-aware), mines dig out nearby rock and deliver stone, huts shelter and feed nearby members, granaries feed one starving member per interval.
- Walls and shrines close the ladder: a finished wall shelters its clan inside its radius (combat blows against sheltered members land at half strength, refreshed at 1 Hz), and a shrine banks faith on the clan while mending nearby members every interval. The stage ladder reaches City-state when all seven stand.
- **War parties:** while a clan pair sits at war, each side sends up to two adults to march on the other's nest and batter it (6 HP/s once in reach). Wars exhaust: after three minutes the pair is forced to an uneasy peace (-20), parties disband and the journal records it. War orders and clocks are transient scratchpad data. Allies are dragged toward the war (one relation point per second with the enemy) unless they are allied with both sides.
- **Raids:** hungry carnivores of another clan near a finished structure chew it (2 HP per raider per settlement tick). A finished wall of the owning clan blocks the raid, unattended structures heal 1 HP/s, and a structure at zero health is removed - the clan then rebuilds that type from its ladder.
- **Devotion** is the player's standing, persisted with the world: faith is earned by kindness (heals, shrine offerings - each shrine amplifies a heal) and fear by smites. The God Toolbar shows both meters. The Settlements tab spends 15 faith on a Blessing (mend every member, seed food around the nest), and two priced god tools spend the pool: Bless (10 faith, heals and feeds a radius) and Dread (10 fear, panics a radius) - a kind god and a cruel god play differently.
- **Powers:** the pause-menu Powers tab spends the devotion pool on a two-branch tree (`engine/powers.ts`, persisted as `world.powers`): Faith holds Kind Hands (Blessing heals 50% more), Deep Roots (shrines +1 faith) and Divine Harvest (farms grow twice as fast); Fear holds War Drums (siege damage +25%), Long Night (Dread panics 3s longer) and Warband (war parties march one extra warrior). A tier needs the one below it. The same tab offers one-shot **divine acts** (`engine/divineActs.ts`): Bring Rain (8 faith, 30 seconds of rain over the weather cycle) and Strike a Meteor (15 fear, at the centre of your view) - so the pool is a choice between lasting power and acting now.
- **Clan devotion** (0-100, persisted per clan) is how much a clan worships the player: a shrine's offering turns one stored wood or stone into devotion and extra faith, every 20 devotion adds a faith to that shrine's yield, player heals raise it and smites shake it. The Settlements tab shows the meter.
- The Settlements tab in the pause menu is the civilization HUD: one card per living clan with the derived stage, the seven-building ladder (built, building with live progress, open), the nest stockpile and the next requirement, under a full stage ladder (Wanderers, Camp, Settlement, Village, Town, City-state) with the leading stage highlighted. The Clans tab keeps identity and culture.
- **Skills from work** (`skills.ts`, persisted per creature, `SAVE_VERSION` 12): harvesting plants trains Forager, mining trains Miner, finishing a structure trains Builder and sieging an enemy structure trains Guard. Levels are derived from XP (10 per level, max 5) - builders raise structures 10% faster per level, every two Miner/Forager levels add a unit of yield, and guards hit structures 15% harder per level. Clans assign workers by the site's current need (the best builder to raise it, the best miner or forager to supply it), and the inspector shows the strongest earned role. Members tending a farm, granary or shrine train Farmer, Healer or Shaman, and each level improves that building: faster crops, bigger meals, stronger offerings and healing.
- **Professions act** (`roles.ts`): an idle, fed healer walks to and mends the most wounded clanmate (earning Healer as it does), an idle builder patches the clan's most battered finished building at 3 HP/s, a guard intercepts hungry predators near the nest and keeps them panicking, and farmers and shamans drift back to their farm or shrine when nothing else needs them. Roles never override fleeing, courting, sleeping, a work order or a war party.
- Workers show their state over their feet: a swinging pick while gathering (green for plants, grey for stone), a carried bundle while hauling, a hammer while building - the work AI is visible instead of looking idle. The inspector names the current job too.
- **Territory:** every finished nest projects a claim (380px) washed in the clan colour on the ground and on the World Map; overlapping claims of different clans are marked Contested in the Settlements tab. Claims are derived from nests on read - never stored.
- The settlement stage (Wanderers, Camp, Settlement, Village, Town, City-state) is derived from finished structures, never stored. Work orders live in the scratchpad and are never saved; work yields to fleeing, courtship, sleep and the water escape.

### Chronicle
- Derived from the journal (`features/chronicle`): entries are cut into chapters by a 180-second silence or a 12-entry cap, and each chapter is titled by its most significant event (war, siege, lost structure, extinction, discovery, disaster - in that order).
- The Chronicle tab in the pause menu lists chapters newest first with their time range and every formatted event. Nothing is stored, so it can never disagree with the journal.
- The same tab toggles to clan pages: one consolidated card per living clan with members, stage, finished structures, surviving memes, culture, devotion and its strongest ally and rival. Derived on read like the chapters; extinct clans stay in the Clans tab as history.
- The postcard carries the latest chapter as its saga caption, so a shared image says which era it came from.

### Field Journal
- A capped 200-entry log of notable events: kills, starvation, old age, extinctions, immigration, weather changes, level 5/10 milestones and player actions.
- Entries store a template key plus data, so old saves stay readable when copy changes.
- A search box filters entries by their formatted text - creature names, clan names and event words all match - and combines with the category tabs.
- Record-breaking generations are logged; ordinary births are not, keeping the log a highlight reel.
- Deaths are explained as "why it died" toasts: starvation, old age, drowning, predation (predator and prey) or a generic perishing.

### Postcards
- The pause menu composites the live canvas with a caption strip: save name, day, elapsed minutes, populations, max generation and the biodiversity grade.
- Shared through the Web Share API where file sharing is supported, otherwise downloaded as a PNG.

### Biodiversity Grade
- Shannon entropy over the diet x movement x size clusters (27 possible), graded S/A/B/C/D in `worldDigest.ts`.
- Shown live in the HUD next to the creature counter and in the analytics panel (Diversity tab, CSV export).

### Milestones & Trophies
- Ten declarative achievements in `features/milestones`: first release, first meal, first birth, first kill, level 10, 100 creatures, generation 10, grade B, drought survived with every diet alive, first extinction. Each pays Research Points once, so the first unlock lands in the first session.
- The Darwinpedia trophy shelf expands into a readable album (name, description and reward per achievement, locked ones hidden), and filling all ten pays a one-time 250 RP bonus.
- Evaluated once per second against the world digest and journal; unlocking shows a toast, writes to the Field Journal and persists in the `collection_progress` IndexedDB store (cross-save).

### Analytics Scrubber
- Hovering or dragging the graph reads exact values per second.
- Journal events are drawn as marker ticks on the timeline (kills/extinctions, weather, milestones, player actions).

### Food Web Panel
- The analytics panel has a Food Web tab: one line per diet x movement x size cluster with live counts, what it eats and what eats it, plus live plant/meat/diet totals. It reads the running world at 1 Hz - no new simulation data.

## Expeditions (Directed Play)

### Starting a Run
- Launched from the title screen; a run is a fresh world with its own terrain, starter creatures and rules. Save slots are untouched.
- Expeditions disable immigration, so extinction is a real loss.
- The Daily Terrarium seeds terrain, spawns and the simulation PRNG from the date, so everyone gets the same world that day; best scores are kept per day.

### Rules
- Win/fail conditions are pure predicates over `{ world, digest, journal, elapsed }`, evaluated once per second (`features/scenarios`).
- Fail conditions win ties - a dead ecosystem is never a victory.
- Score = survived seconds + biodiversity x 100 + max generation x 50.

### First Scenarios
- **Drought Watch:** survive 4 minutes with every diet alive.
- **Apex:** raise your starter creature to level 5 before it dies.
- **Balance:** hold grade B+ for 5 minutes with every diet alive.

### Keeping a Run
- **Share codes** turn an exported save into pasteable text (`utils/shareCode.ts`): deflate-raw plus base64url when the browser supports it, plain base64url otherwise, with a prefix that says which. The pause menu can copy the active slot's code or import a pasted one (same confirmation as files). This is the mobile-friendly alternative to a file download.
- A running expedition has no save slot. The pause menu offers **Save World to a Slot**: pick one of the three slots and the world is written there, becomes the active slot and autosaves like any sandbox game. Occupied slots ask before overwriting.
- The saved world reloads as a plain sandbox (scenario state is not persisted).
- In the other direction, the pause menu has an **Expeditions** shortcut that returns to the title with the picker open, and the Director suggests it after three minutes in a sandbox.

### Story Campaigns
- Chapters reuse the expedition engine: a chapter is a `Scenario` with a `campaign:` id (`features/campaigns`). The picker lists them under the campaign, locking each behind the previous one, and winning a chapter records it in a localStorage set, so the story survives every world.
- Completed chapters keep their outro text in the picker; nothing about the story is stored in save slots.

## Meta-Progression

### Collection Sets
- Derivable from the catalog: diets (3), movements (3), sizes (3) and the full 27 species grid. Nothing is stored, so sets can never drift from collected data.
- Completed sets are badged in the catalog strip.

### Streaks & Calendar
- Entering any world marks the local calendar day (`features/streaks`, localStorage): consecutive days extend the streak, a gap restarts it and the best is kept. The Expeditions picker shows a 28-day calendar beside the Daily Terrarium.

### Experiments (predict-then-observe)
- The pause-menu Experiments tab runs one hypothesis at a time (`engine/experiments.ts`): the game applies exactly one treatment (remove every carnivore, plant a bloom, call a drought), measures a number before and after a 60-second window, and reports whether the observed direction matched the prediction. Running and last verdict live in the scratchpad - transient, never saved.
- The same tab runs a guided lesson (`engine/lessons.ts`): three steps, each asking the player's own prediction before the experiment runs; the verdicts collect into a plain-text summary that can be copied for a class. Starting a lesson seeds the session from its id (the summary prints the seed), so every student gets the same random draws; ending it restores the previous generator, so a daily expedition keeps its own seed.

### Goals
- Three rotating objectives in the HUD (`features/goals`), detected from the world every half second and persisted locally. The first set is the guided first session (release, eat, birth) and pays the 25 RP First Steps reward; later goals (hunts, population, discoveries, generations) pay their own one-time reward.

### Research Points
- Earned once per milestone (50) and once per expedition win (100), keyed by award id so reloading never pays twice.
- Balance persists in the `collection_progress` store next to milestones and expedition records.

### Unlocks
- Four extra drawing colours in the creation palette, bought from the shown RP balance.

### Research Tree
- Eight nodes in three tiers (`features/research`), bought with RP from the pause menu's Research tab. Ownership is an id in the rewards store's `unlocks`, so purchases are idempotent and survive reloads; prerequisites gate each tier and are enforced both in the panel and in `purchaseResearchNode`.
- Every node has a real effect, interpreted once by `researchTotals(unlocks)`:
  - **Field Notebook:** a fourth Active Research pin.
  - **Fertile Start / Pack Bond:** +12 starting plants / one extra starter creature in new sandboxes (expeditions stay seed-identical).
  - **Bloom Tool:** unlocks the Bloom god tool, which plants a cluster of food.
  - **Deep Thicket:** the Thicket brush paints 5x5 instead of 3x3.
  - **Thermal Eye / Tusk Jaw:** two extra creation decals with their own stat modifiers.
  - **Cartographer:** the World Builder terrain brush reaches size 12.

## World Drama

### Acts of God
- Seeded events on a 90-180 s cadence after a 2-minute warm-up (`EventSystem`), each telegraphed for 5 s and logged to the Field Journal.
- **Meteor Strike:** radial damage and a lightning VFX at a random point.
- **Plague:** 12 s of damage to ~25% of the population.
- **Bloom:** 30 fully grown plants.
- **Migration Wave:** immigrants queued through the normal pipeline.
- **Cold Snap:** 30 s of extra hunger drain.
- Effects are bounded and duration-limited; every random choice uses the seeded PRNG so a daily run replays identically.
- Expeditions disable events by default.

### The Director
- Pure candidate generation in `director.ts`: starving creature, diet near extinction, drought, crowding, thriving.
- Highest priority off cooldown wins; one tip at a time, auto-dismissed, never pauses or penalizes.

### Habitat Pressure
- Standing on grass restores a little hunger; crossing rock costs extra. Terrain therefore nudges survival (and who reproduces) beyond just movement speed.
