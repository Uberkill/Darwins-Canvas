# The civilization era - feature roadmap

> The long-horizon plan for turning the terrarium into a living society.
> `docs/ROADMAP.md` keeps the near-term queue; `docs/design.md` records what
> exists; this file is the big arc. A living plan: rewrite freely.

## North star

The ecosystem already answers *"what happens if I draw this creature?"*. The
civilization era answers the next question: **"what happens if I leave them
alone long enough?"**

Three rules for every feature below:

1. **Emergent, not scripted.** Clans, trades and wars grow out of needs,
   resources and relationships - never cutscene triggers.
2. **Observable.** If the player cannot see it in the terrarium or read it in
   the journal, it is not done.
3. **Explainable.** Every new behaviour gets a post-mortem line, an inspector
   row or a chronicle entry. The game teaches what it simulates.

## The five loops

| Loop | Question it answers | Existing base |
|---|---|---|
| Survival | Will it live? | hunger, stamina, predation, weather |
| Settlement | Where will it stay? | terrain, plants, structures (new) |
| Society | Who is with whom? | bonds, courtship, care, lineage |
| Knowledge | What does it know? | levels, evolution lab, journal |
| Faith | Who does it pray to? | the player as a god (new) |

Each loop feeds the next: survival pressure creates settlements, settlements
create society, society creates knowledge, knowledge creates faith, faith gives
the player levers that reshape survival.

---

## 1. Clans - identity from lineage

The lineage registry already stores every creature's parents, generation,
diet, movement and size. A clan is the *cultural* layer on top of that tree.

- **`clanId` on every creature**, inherited at birth from one parent (or a new
  clan when two clans mate - the alliance case).
- **Clan registry** next to `engine/lineage.ts`: id, generated name ("Clan
  Ember", "The Moss Folk"), colour, totem, foundedAt, member count, knowledge
  set, relations, prestige. Capped and persisted like lineage nodes.
- **Naming** is deterministic from the clan id and founder traits - the same
  seed always produces the same clan name, so saves stay stable.
- **Schisms:** a clan over a population or distance threshold splits; the
  daughter clan inherits part of the knowledge. The clan tree then mirrors the
  family tree, with its own branches and extinctions. *Shipped: a clan over 16
  members splits off its farthest members into a daughter that inherits half
  the knowledge, culture and stockpile.*
- **Extinction:** the last member dies - journal *"Clan Ember faded into
  memory"*, its knowledge is lost with it.
- **Clan colours** drive a terrarium outline/tint and the HUD, so you can see
  territory at a glance.

### Identity: faces, markings and homes
- **Faces from mood:** the existing mood system already drives speech bubbles;
  map moods to eye/mouth states so a hungry creature looks hungry and a
  courting one looks lovestruck.
- **Clan markings:** a clan colour tints a creature's outline or hue shift, so
  you can read allegiance at a glance in a crowded country.
- **Homes:** nests and huts are the visible "house" - a creature's home
  is where it sleeps, stores food and returns to.

## 2. Settlements - creatures that build

This is the big structural addition: a second world entity beside creatures
and plants.

- **`world.structures`** with `spawnStructure` / `killStructure` in
  `engine/entityManager.ts`, a depth-sorted render pass, and a save schema
  entry (`SAVE_VERSION` bump + migration + `sanitizeStructure`).
- **Structure record:** id, type, x, y, ownerClanId, health, progress,
  storage, level.
- **Types and functions:**

| Structure | Unlocks | Effect |
|---|---|---|
| NEST | camp | babies spawn here, safer reproduction, small cache |
| HUT | settlement | housing, raises the local population soft cap |
| GRANARY | settlement | stores food through droughts |
| FARM | farming | grows food in adjacent plots, faster near water |
| MINE | mining | yields stone over time from a rock cell |
| WALL | masonry | blocks predators and rival raids, has health |
| WORKSHOP | tools | faster building, unlocks the tech tree |
| SHRINE | ritual | generates faith, marks territory |
| TOTEM | prestige | clan identity, unlocks knowledge |
| MONUMENT | city-state | late-game prestige and chronicle chapters |

- **Construction is physical:** builders carry materials, progress rises with
  each trip, several builders stack. A half-built wall is visible and
  vulnerable.
- **Decay and damage:** structures lose health over time; predators raid
  nests, wars batter walls, meteors flatten anything. Repair is a work task.

## 3. Resources and work

- **Materials:** wood/fibre from thicket and plants, stone from rock cells,
  food from plants and meat. Mining a rock cell turns it to dirt and marks
  terrain changed - the mine literally carves the map.
- **Carry capacity by size:** SMALL 1, MEDIUM 3, LARGE 8. Hauling becomes a
  real job and size finally matters beyond combat.
- **Task board per settlement:** gather, build, repair, farm, mine, haul,
  defend. Idle creatures claim the highest-priority open task.
- **Work AI:** a new rung in the `creatureState.ts` priority table -
  `FLEE > COURT > SLEEP > WORK > FORAGE > CARE > WANDER` - with hysteresis so
  a builder finishes its trip. Work only above a hunger threshold.
- **Skills:** work grants XP (builder, miner, farmer, guard, healer, shaman).
  Specialisation emerges from what a creature does, and role labels appear in
  the inspector. *Shipped: all seven skills train from real work, war or ritual
  (Builder, Miner, Forager, Guard, Farmer, Healer, Shaman), each with an effect;
  clans assign workers by skill and the inspector shows the strongest role.*

## 4. Civilization stages

Derived, never stored as a script: `settlementDigest.ts` (pure, like
`worldDigest.ts`) computes a stage from population, structures, knowledge and
prestige.

| Stage | Name | Requirement | Unlocks |
|---|---|---|---|
| 0 | Wanderers | - | current game |
| 1 | Camp | nest + cache | clan identity, simple roles |
| 2 | Settlement | huts + farm | farming, storage, families |
| 3 | Village | shrine + workshop, 8 pop | ritual, tools, role assignment |
| 4 | Town | walls + mine, 20 pop | defence, trade, diplomacy |
| 5 | City-state | monument + laws, 40 pop | governance, warfare, writing |

The HUD shows the leading clan's stage, its next requirement and a one-line
reason - the same shape as a research node.

## 4b. Scaling the world - from island to country

The world is already scalable: `mapSizeMultiplier` multiplies the base world
(`getWorldWidth/Height`), terrain is a `Uint8Array` of 100px cells, the spatial
grid and the population caps scale with area, and the renderer culls to the
camera. World Setup offers Small (1x), Standard (2x) and Large (3x), with caps
of 250, 1000 and 2250 creatures.

Measured on a development desktop (fixed step only, 30 steps per size):

| Creatures | ms/frame | Share of a 16.7ms frame |
|---|---|---|
| 100 | 0.39 | 2% |
| 300 | 1.00 | 6% |
| 600 | 1.66 | 10% |
| 1000 | 4.27 | 26% |

Space is cheap; creatures are the cost. So a bigger country should add area
without multiplying the population cap - **density, not headcount**, is what
separates factions.

### Changes needed
1. **Decouple cap from area above 3x - shipped.** Creature and plant caps
   plateau at the 3x ratio, so 4x keeps the same ceiling and gains room.
2. **Add a 4x "Continental" size - shipped.** A frame-budget probe still
   belongs in the gate before we go to 5x.
3. **Navigation for a big world:** a World Map overlay (terrain, life, camera
   viewport, click-to-travel) shipped; an always-on minimap, camera bookmarks,
   "jump to next settlement" and zoom-to-clan are still open.
4. **Territory overlay:** clan colours on the terrain at low opacity, read
   from a per-cell claim map - never per creature per frame. *Progress:* a
   per-settlement claim wash (ground and World Map) with contested badges is
   shipped; per-cell terrain tinting is still open.
5. **Faction separation:** a claim radius per settlement, relation decay with
   distance, and spawn clustering around the founding camp.
6. **Keep the simulation uniform across the map.** No off-screen LOD that
   changes behaviour: determinism first, optimise the hot paths instead.

### Memory risk
The terrain bake is capped at `MAX_TERRAIN_BAKE_DIMENSION` (2560px) and
upscaled, so a 4x world does not multiply baked pixels - the existing cap
holds. The remaining mobile risk is the creature count, not the map.

## 5. Knowledge and culture - the meme layer

Genes are inherited; knowledge is *taught*. This is the mechanic that makes
civilization feel alive.

- **Clan knowledge set:** FIRE, TOOLS, FARMING, MASONRY, WEAVING, RITUAL,
  TRADE, WARFARE, WRITING.
- **Discovery:** earned by repeated action (masonry after 20 built walls),
  structures (a shrine invites ritual), or events (a meteor inspires awe).
- **Teaching:** knowledge spreads from holders to nearby clan members and from
  parents to children. Children born to knowledgeable parents start ahead.
- **Loss:** if every holder dies before teaching, the knowledge is gone -
  a dark age with a journal entry (*"The secret of fire was lost"*). This one
  rule produces collapse stories for free.
- **Culture points** accumulate from social acts (courtship, care, grooming,
  shared meals) and gate the higher stages.
- **Divergence:** two clans with different discoveries become recognisably
  different cultures - farmers vs raiders - without scripts.

## 6. Faith - the player becomes part of the world

The player is already a god with a toolbar. This loop gives that a in-world
reason.

- **Belief from experience:** heals breed gratitude ("the Hand"), smites breed
  fear ("the Storm"), meteors breed awe. Each clan keeps a devotion meter per
  emotion.
- **Shrines amplify** belief, and offerings (food, creatures) earn more.
- **Two currencies:** Faith (worshipped, unlocks benevolent powers) and Fear
  (feared, unlocks destructive ones). Both are spendable - a cruel god and a
  kind god are different playstyles, not good/bad endings.
- **Powers with costs** (this is roadmap item 12, now with a source): rain,
  bless, whisper, manifest, raise, quake. Costs keep miracles special.
- **Player as patron:** pick a clan, receive its prayers as tiny requests
  ("our children starve"), answer or ignore them.

## 7. Conflict and diplomacy

- **Territory:** structures project a claim radius; overlapping claims cause
  friction.
- **Relations -100..100:** raised by inter-clan mating and trade, lowered by
  border friction, raids and cannibalism.
- **War:** a clan with WARFARE and low relations sends raids at granaries and
  shrines; defenders use walls and guards. War exhaustion forces peace.
- **Predator raids:** carnivore packs attack nests - the ecosystem stays a
  threat even after civilization starts.
- **Alliances** through marriage, and **schisms** through betrayal.
- The player can incite (whisper) or enforce peace (awe).

## 8. Creature abilities - deeper character design

The decal system is the genome editor. Extend it from eyes and mouths to
body parts with real trade-offs.

- **New decal families:** LIMBS (speed, carry), WINGS (hop distance), FINS
  (swim, no drowning), HORNS (damage), ARMOUR (health), HANDS (build speed),
  GILLS (water breathing). Each costs DNA and carries a downside.
- **Active abilities with cooldowns:** howl (pack morale), burrow (escape),
  graze (fast recovery on grass), stone toss (ranged), dance (courtship
  speed), last stand (fight below 20% health).
- **Skill levels:** each ability earns XP when used; levels raise potency -
  a creature becomes a specialist by living, not by opening a menu.
- **Hybrids:** cross-diet mating can produce intermediate traits, while the
  27-cluster biodiversity metric stays intact.
- **Evolution Lab** stays the player-authored moment: add parts by hand at
  level 10, then let inheritance spread them.

## 9. The chronicle - turning history into story

- The journal already records kills, extinctions, weather, milestones and
  player actions. The chronicle groups it into **chapters** by era and clan:
  *"The Founding of Clan Ember"*, *"The First War"*, *"The Long Drought"*.
- Chapter titles are templates over real data - no generated prose needed.
- A **Chronicle panel** (pause menu) lists chapters with highlights, and each
  clan page shows its settlements, knowledge, allies and rivals.
- **Hall of Fame:** legendary creatures (bosses, record lifespans, most
  kills) persist across saves with their story and family tree.
- Export a **saga postcard**: the postcard pipeline already composites the
  canvas - add a chapter caption.

## 10. Player experience and quality of life

### Observation
- **Timeline scrubber:** the simulation is deterministic - keep a short input
  ring buffer and let the player rewind 10-30 seconds. This is the single
  biggest learning feature the engine can support.
- **Slow motion:** 0.25x for watching a hunt or a build.
- **Cinematic camera:** follow a clan, a settlement or a creature; hide the
  HUD for a clean shot.
- **Photo mode:** pause, frame, caption, save - reuses the postcard code.

### Understanding
- **Settlement inspector:** population, stage, structures, knowledge, mood,
  next requirement - a 1 Hz panel like the creature inspector.
- **Clan page:** tree, territory, relations, chronicle.
- **Toast aggregation:** "3 creatures died - 2 starved, 1 hunted" instead of a
  flood of individual post-mortems.
- **Journal search/filter** by clan, type and creature.
- **Darwinpedia search and sort**, by species, diet and grade.
- **"The story so far" recap** on load: one screen of the last chapter.

### Accessibility
- Colour-blind-safe palette option, larger-type mode, read-aloud labels and
  a "simple words" mode for younger players (roadmap item 15).
- Gamepad support and a documented shortcut sheet.
- Reduced-motion coverage for every new effect.

### Persistence and platform
- Save thumbnails and slot names.
- Export/import share codes for worlds and creatures.
- PWA share target so a postcard can be shared from the OS sheet.
- Optional diagnostics: frame-time budget probe, long-run soak.

---

## Phasing - each phase ships playable

### Phase 1 - Clans and culture (small)
Clan registry, clan identity and colours, the meme/knowledge spread, roles
from skills, nest structure. Deliverable: creatures visibly belong to named
groups and pass knowledge to children.

*Progress:* Phase 1 is shipped - clan identity (registry, inheritance/joining/
founding, extinction records, colour rings, inspector row, Clans tab) and
culture as memes (knowledge ids on creatures, teaching within range, loss when
the last holder dies, culture-gated discoveries, inheritance from both
parents). `SAVE_VERSION` is 5. Roles from skills and nest structures are the
remaining Phase 1 ideas, folded into Phase 2.

### Phase 2 - Settlements (large)
Structures, resources, carry capacity, the work AI, farms and mines, the
settlement digest and HUD. Deliverable: a camp grows into a village on its own.

*Progress:* four slices shipped - the `Structure` entity (persisted,
rendered, validated), the work AI (gather/haul/build), nests that anchor a
clan and its newborn spawns, farms, huts, granaries and mines with their
effects, the stone economy, the derived settlement stage, and the economy of
carry: size-based carry capacity, plant lumber yields, and a persisted clan
stockpile at the nest that construction draws from - plus the Settlements tab
as the civilization HUD (stage, building ladder, stockpile, next requirement),
walls that shelter a clan in combat, shrines that bank faith and mend the
faithful, the City-state stage, and predator raids that damage structures
(walls block them, settlements regrow). The Phase 3 faith economy and clan
warfare are the next big steps.

### Phase 3 - Civilization (large)
Stages, the knowledge tree and its loss, shrines and faith, diplomacy and war.
Deliverable: two clans with different cultures can fight and trade.

*Progress:* faith is a real economy - one persisted devotion pool (faith from
kindness and shrines, fear from smites), shown on the God Toolbar, spent on the
Settlements-tab Blessing, on the priced Bless and Dread god tools, and on a
three-tier Powers tree per branch (Faith: Kind Hands, Deep Roots, Divine
Harvest; Fear: War Drums, Long Night, Warband). Clans now
keep persisted pairwise relations: mating warms a pair, kills and raids cool
it, border friction wears it down, wars close mating borders, and the Clans tab
shows the strongest ties. War now has war parties that march on enemy nests and
a war-exhaustion clock that forces peace; friendly settlements trade stockpiles,
allies stop border friction, allied trade carries memes between cultures, and
allies are dragged toward each other's wars. Per-clan devotion meters and
shrine offerings are shipped too, as is the Faith/Fear power tree, and the
Clans tab now lets the player spend devotion to warm, incite or broker peace
between clans. Formal treaties and alliance pacts chosen by the player remain.

### Phase 4 - Chronicle and share (medium)
Chapter generation, the Hall of Fame, the saga postcard, civilization
expeditions ("raise a town", "unite three clans", "survive a war").

### Phase 5 - Deep time (medium)
Dynasties and naming, monuments, lesson mode, breeding lab, comparison runs.

---

## Technical enablers and risks

- **Save schema churn** is the biggest risk: structures, clans and knowledge
  all need versioned migration and validation (`saveSystem.ts`,
  `entityValidation.ts`). Ship each array behind its own migration.
- **AI cost:** work tasks add steering targets, not pathfinding. Keep the
  force-based movement and let creatures collide/avoid; add a cheap target
  commitment like the existing hunt lock. Full A* only if a probe proves it
  necessary.
- **Entity count:** structures are static, so they are cheap; cap them per
  settlement and cull off-screen in the render pass.
- **Determinism:** every new random draw goes through `engine/random.ts`; the
  soak determinism test must stay green.
- **React flood:** settlement/clan panels poll at 1 Hz and read pure digests -
  never per-frame creature state.
- **Test strategy:** pure digest and task-board tests, golden-master seeded
  runs for civilization outcomes, probes for economy balance.

## What not to build (yet)

- No RTS micromanagement - the player is a god, not a general.
- No real pathfinding before a measured need.
- No scripted campaign before the emergent systems produce stories.
- No multiplayer or accounts before the single-player civilization is fun.

## Measures

- time to first structure
- structures per settlement and settlement survival rate
- knowledge discoveries and losses per run
- wars per hour, alliances per hour
- clan extinction rate
- share actions and expedition completion

If a feature does not move one of these, cut it.
