import type { SpatialGrid } from '../engine/SpatialGrid';

// ─── Creature enums ───────────────────────────────────────────────────────────
export type CreatureSize  = 'SMALL' | 'MEDIUM' | 'LARGE';
export type MovementType  = 'CRAWLER' | 'HOPPER' | 'PACER';
export type DietType      = 'HERBIVORE' | 'CARNIVORE' | 'OMNIVORE';
type CreatureState = 'IDLE' | 'MOVING' | 'EATING' | 'JUMPING' | 'PAUSED' | 'FIGHTING';
type BehaviorState = 'WANDERING' | 'FORAGING' | 'FLEEING' | 'SLEEPING' | 'COURTING' | 'CARING';
export type MoodType = 'HAPPY' | 'SCARED' | 'HUNGRY' | 'SLEEPY' | 'ANGRY' | 'JOY' | 'LOVE' | 'GRIEF';

// ─── Core entity: Creature ────────────────────────────────────────────────────
export interface Creature {
  // Identity
  id:          string;
  name:        string;   // assigned at creation
  parentId?:   string | null; // null for creatures created by the player
  drawingData: string;   // Base64 PNG — set once at creation, never changes

  // Position
  x: number;
  y: number; // Logical Y on the ground plane
  z: number; // Elevation (for Hoppers)

  // Traits (set at creation, immutable)
  size:     CreatureSize;
  movement: MovementType;
  diet:     DietType;

  // Cached stats (derived from size at creation — never recalculated per-frame)
  speed:          number;   // px/second
  hungerDrainRate: number;  // hunger points/second
  renderScale:    number;   // visual scale multiplier
  maxHealth:      number;
  damage:         number;   // damage per second in combat

  // Live simulation state
  health:    number;        // 0 to maxHealth
  hunger:    number;        // 0–100; starts at STARTING_HUNGER (80)
  direction: { vx: number, vy: number }; // normalized 2D vector
  state:     CreatureState;
  behavior:  BehaviorState;
  mode?:     CreatureMode; // resolved behaviour mode (see creatureState.ts)
  modeSince?: number;      // world time the current mode started (hysteresis)
  targetId:  string | null; // ID of the entity we are chasing/fleeing
  sightRadius: number;      // How far the creature can see (px)
  age:       number;        // total seconds alive
  maxAge:    number;        // maximum lifespan in seconds
  generation: number;       // genetic lineage depth (1 = created by player)
  currentScale: number;     // live scale (0.5 for babies, up to 1.5 for adults)
  panicTimer: number;       // time remaining for fleeing fear Memory

  // Stamina & Combat
  stamina:    number;       // 0 to maxStamina (drained when fleeing)
  maxStamina: number;
  lungeTimer: number;       // active lunge time remaining
  lungeCooldownTimer: number; // time until next lunge can be used
  eatingTimer: number;      // active eating time remaining

  // Movement sub-state (all movement types share the struct; only relevant fields used)
  hopPhase:       number;   // radians — sine wave phase for HOPPER
  hopPauseTimer:  number;   // seconds remaining in between-hop pause
  pacerMoveTimer:  number;  // seconds of burst movement remaining
  pacerPauseTimer: number;  // seconds of pause remaining
  pacerPaused:    boolean;  // is the pacer currently stopped?

  // Reproduction
  reproductionCooldown: number; // seconds until next reproduction allowed
  mateId?: string | null;       // courtship partner / pair bond
  courtshipTimer?: number;      // seconds left in the mating dance
  griefTimer?: number;          // seconds of mourning after a mate dies
  bondId?: string | null;       // long-term partner, preferred for mating
  careTimer?: number;           // seconds left of parental care
  careTargetId?: string | null; // the baby being watched over
  lastSpokenAt?: number;        // HUD speech bubble pacing
  speechUntil?: number;
  lastAlarmAt?: number;         // predator alarm-call pacing

  // Personality & Brain
  bravery:   number;        // 0.0 to 1.0 (0 = skittish, 1 = fearless)
  kills:     number;        // Lifetime kills
  foodEaten: number;        // Lifetime plants eaten
  level:     number;        // 1 to 10, computed from kills and foodEaten
  /** Set once the player has evolved it in the Evolution Lab; never resets. */
  hasEvolved?: boolean;
  mood:      MoodType;      // Current emotional state
  intent:    string;        // "Inner thoughts" text

  // Visuals
  decals: Decal[];
  bakedSprites?: {
    IDLE: string;
    SLEEPING: string;
    EATING: string;
    FIGHTING: string;
  };

  // Evolution & Genetics
  hueShift:           number;
  baseDrainRate:      number; // Base metabolism before stat multipliers
  baseStats: {
    speed: number;
    sightRadius: number;
    maxHealth: number;
    renderScale: number;
    damage: number;
  };
  hitTimer: number; // time remaining for damage flash/shake
  /** Last non-combat damage source, so a natural death can be attributed honestly. */
  lastDamageCause?: 'EVENT' | 'DROWNED' | 'STARVED';
  /** The cultural group this creature belongs to. Persisted with saves. */
  clanId?: string;
  /** Memes (knowledge ids) this creature carries; taught, inherited, and lost. */
  knowledge?: string[];
  /** Accumulated skill XP; levels are derived. Persisted with saves. */
  skills?: Partial<Record<SkillId, number>>;
}

/** Competence earned by work, war and ritual (see engine/skills.ts). */
export type SkillId = 'BUILDER' | 'MINER' | 'FORAGER' | 'GUARD' | 'FARMER' | 'HEALER' | 'SHAMAN';

// ─── Structures (settlements) ────────────────────────────────────────────────
export type StructureType = 'NEST' | 'FARM' | 'MINE' | 'HUT' | 'GRANARY' | 'WALL' | 'SHRINE';

export interface Structure {
  id: string;
  type: StructureType;
  x: number;
  y: number;
  clanId: string;
  health: number;
  maxHealth: number;
  /** 0..1; 1 means finished. */
  progress: number;
  /** Wood delivered to the construction site. */
  wood: number;
  /** Stone delivered to the construction site. */
  stone?: number;
  builtAt?: number;
  /** Last time this structure produced an effect (seconds of world time). */
  lastActionAt?: number;
}

/** Materials a clan keeps at its nest, ready for the next structure. */
export interface ClanStockpile {
  wood: number;
  stone: number;
}

/** The player's standing with the living world: worshipped and feared. */
export interface Devotion {
  faith: number;
  fear: number;
}

/** One diplomacy record per unordered clan pair (`a < b`), -100..100. */
export interface ClanRelation {
  a: string;
  b: string;
  value: number;
}

/** An experiment the player started, counted down in world time. */
export interface RunningExperiment {
  id: string;
  startedAt: number;
  baseline: number;
  /** The player's own prediction, when they made one (lesson mode). */
  predicted: 'UP' | 'DOWN';
}

/** A guided lesson: an ordered experiment sequence with the results so far. */
export interface RunningLesson {
  id: string;
  step: number;
  results: ExperimentOutcome[];
}

/** What a finished experiment showed, kept for the panel. */
export interface ExperimentOutcome {
  id: string;
  title: string;
  baseline: number;
  result: number;
  predicted: 'UP' | 'DOWN';
  observed: 'UP' | 'DOWN';
  correct: boolean;
}

/** A creature's current settlement job. Transient: lives in the scratchpad. */
export interface WorkOrder {
  structureId: string;
  phase: 'GATHER' | 'HAUL' | 'BUILD';
  resource: 'WOOD' | 'STONE';
  gatherX: number;
  gatherY: number;
  timer: number;
  /** Units in hand. A haul delivers the whole load, not one unit. */
  carried: number;
  /** True while loading from the clan's nest stores instead of a wild source. */
  fromStockpile: boolean;
}

// ─── Clans (cultural identity on top of lineage) ─────────────────────────────
/**
 * A clan's inherited temperament. It biases how the clan's relations move:
 * WARLIKE wears them down faster, PEACEFUL lets grudges fade and keeps
 * friendships, TRADER opens trade earlier, DEVOUT earns more faith.
 */
export type ClanTradition = 'PEACEFUL' | 'WARLIKE' | 'TRADER' | 'DEVOUT'

export interface Clan {
  id: string;
  name: string;
  color: string;
  foundedAt: number;
  /** Set once no living creature carries the clan; the record stays for the chronicle. */
  extinctAt?: number;
  /** Accumulated from member actions; gates the next discovery. */
  culture?: number;
  /** Knowledge ids the clan has discovered (holders may still die out). */
  discovered?: string[];
  /** Materials banked at the clan's nest; building draws from here first. */
  stockpile?: ClanStockpile;
  /** How much the clan worships the player, 0-100; raises the faith shrines yield. */
  devotion?: number;
  /** Inherited temperament; absent in old saves and filled on load. */
  tradition?: ClanTradition;
}

// ─── Core entity: Plant ───────────────────────────────────────────────────────
export interface Plant {
  id:          string;
  type?:       'PLANT' | 'MEAT'; // If undefined, assume 'PLANT'
  x:           number;
  y:           number;
  growthStage: number;  // 0.0–1.0 — drives visual size
  wobblePhase: number;  // radians — drives organic sway animation
}


// ─── Creature behaviour ─────────────────────────────────────────────────────
/** Single-source-of-truth behaviour mode, resolved once per tick. */
export type CreatureMode = 'WANDER' | 'FORAGE' | 'FLEE' | 'SLEEP' | 'COURT' | 'CARE';
export interface LineageNode {
  id:         string;
  parentId:   string | null;
  name:       string;
  generation: number;
  diet:       DietType;
  movement:   MovementType;
  size:       CreatureSize;
  hueShift:   number;
  bornAt:     number;
  diedAt?:    number;
}

// ─── Event journal ───────────────────────────────────────────────────────────
export type JournalEntryType =
  | 'KILL' | 'STARVED' | 'OLD_AGE' | 'PERISHED' | 'BORN'
  | 'LEVEL_UP' | 'EXTINCTION' | 'IMMIGRATION' | 'WEATHER' | 'PLAYER_TOOL' | 'MILESTONE' | 'EVENT';

export interface JournalEntry {
  t:            number; // world.totalTime when recorded
  type:         JournalEntryType;
  textKey:      string; // template key; `data` supplies the values
  creatureIds?: string[];
  data?:        Record<string, string | number>;
}

// ─── World events (Acts of God) ──────────────────────────────────────────────
export type WorldEventType = 'METEOR' | 'PLAGUE' | 'BLOOM' | 'MIGRATION' | 'COLD_SNAP';

// ─── Camera ───────────────────────────────────────────────────────────────────
interface CameraState {
  x: number;
  y: number;
  zoom: number;
}

// ─── Population Tracking ──────────────────────────────────────────────────────
export interface EcosystemDataPoint {
  time: number;
  carnivore: number;
  omnivore: number;
  herbivore: number;
  plant: number;
  meat: number;
  birthsCarn: number; birthsOmni: number; birthsHerb: number;
  starvationCarn: number; starvationOmni: number; starvationHerb: number;
  huntedCarn: number; huntedOmni: number; huntedHerb: number;
  damageCarn: number; damageOmni: number; damageHerb: number;
  caloriesCarn: number; caloriesOmni: number; caloriesHerb: number;
  maxGeneration: number;
  biodiversity?: number; // Shannon entropy over creature clusters (added in v3 saves)
}

export interface EcosystemAnalytics {
  currentSecondAccumulator: {
    birthsCarn: number; birthsOmni: number; birthsHerb: number;
    starvationCarn: number; starvationOmni: number; starvationHerb: number;
    huntedCarn: number; huntedOmni: number; huntedHerb: number;
    damageCarn: number; damageOmni: number; damageHerb: number;
    caloriesCarn: number; caloriesOmni: number; caloriesHerb: number;
  };
  history: EcosystemDataPoint[];
}

// ─── World state (lives in worldRef — NOT in Zustand) ────────────────────────
export interface VisualEffect {
  id: string;
  type: 'LIGHTNING' | 'HEAL' | 'SPAWN' | 'HEART';
  x: number;
  y: number;
  timer: number;    // Current time remaining (in seconds or arbitrary units)
  maxTimer: number; // Total duration of the effect
  seed: number;     // Random seed for procedural effects
}

/**
 * Transient per-world runtime state.
 *
 * NEVER serialized: saves only persist entities, terrain, the clock and the
 * journal/lineage story data. Anything here can hold references, Sets or Maps
 * that JSON could not round-trip.
 */
export interface WorldScratchpad {
  deletedCreatureIds: Set<string>;
  deletedPlantIds:    Set<string>;
  spatialGrid:        SpatialGrid;
  terrain?:           Uint8Array; // Grid-based biome terrain
  terrainWidth?:      number;     // Grid width for 2D mapping
  terrainHeight?:     number;     // Grid height for 2D mapping
  preGeneratedTerrain?: { data: Uint8Array; tw: number; th: number }; // handed from the World Builder
  immigrationTimer?:  number;
  pendingImmigrations?: DietType[];
  /** World time until the player-brought rain ends (see engine/divineActs.ts). */
  rainUntil?:         number;
  /** Seconds left before a rescued diet may be rescued again. Transient. */
  immigrationCooldowns?: Map<DietType, number>;
  journalTimer?:      number;
  lastDietCounts?:    { herbivore: number; carnivore: number; omnivore: number };
  lastWeather?:       'CLEAR' | 'RAIN' | 'DROUGHT';
  maxGenerationSeen?: number;
  immigrationDisabled?: boolean;
  scenarioSubjectId?: string;
  eventsDisabled?: boolean;
  nextEventAt?: number;
  pendingEvent?: { type: WorldEventType; applyAt: number };
  activeEvent?: { type: WorldEventType; endsAt: number };
  plagueVictims?: Creature[];
  lastEventType?: WorldEventType;
  lastEventAt?: number;
  clanTickTimer?: number;
  lastTeachAt?: number;
  deletedStructureIds: Set<string>;
  workOrders?: Map<string, WorkOrder>;
  /** Creatures standing inside a finished wall of their clan; refreshed at 1 Hz. */
  shelteredIds?: Set<string>;
  /** Clan id -> last announced settlement level, so stage-ups journal once. Transient. */
  lastSettlementStages?: Map<string, number>;
  /** Creature id -> the clan its war party marches on. Transient. */
  warParties?: Map<string, { targetClanId: string }>;
  /** Pair key -> seconds spent at war, for exhaustion. Transient. */
  warTimers?: Map<string, number>;
  /** Pair key -> seconds since the last trade, per friendly pair. Transient. */
  tradeTimers?: Map<string, number>;
  /** The predict-then-observe experiment in flight, and the last outcome. */
  experiment?: RunningExperiment;
  lastExperiment?: ExperimentOutcome;
  /** The guided lesson in progress, if any. */
  lesson?: RunningLesson;
  targetLock?: Map<string, {
    ref: Creature;
    kind: 'FLEE' | 'HUNTS_MEAT';
    until: number;
  }>;
  foodMemory?: Map<string, {
    x: number;
    y: number;
    kind: 'HUNTS_PLANT' | 'HUNTS_SCAVENGE' | 'HUNTS_MEAT';
    until: number;
  }>;
}

export interface WorldState {
  creatures:       Creature[];
  plants:          Plant[];
  visualEffects?:  VisualEffect[]; // Optional for backward compatibility with old saves
  plantSpawnTimer: number;   // countdown seconds to next plant spawn
  activeLure:      { x: number; y: number; timer: number } | null;
  totalTime:       number;   // total elapsed seconds
  worldWidth:      number;   // fixed while a world is live; set on create/load
  worldHeight:     number;   // fixed while a world is live; set on create/load
  mapSizeMultiplier: number; // 1x, 2x, 3x size
  mouseX:          number;   // logical cursor X (for hover detection)
  mouseY:          number;   // logical cursor Y (for hover detection)
  hoveredEntityId: string | null;
  flags:           { boundsChanged: boolean, terrainChanged?: boolean };

  // Macro Systems
  timeOfDay:       number;   // 0.0 to 1.0 (cycles every day)
  weather:         'CLEAR' | 'RAIN' | 'DROUGHT';

  // Camera Sub-system
  camera:          CameraState;

  // Zero-GC execution scratchpad (transient; see WorldScratchpad)
  scratchpad: WorldScratchpad;
  // Drag and Drop
  draggedEntityId: string | null;
  // System State
  isPaused: boolean;
  
  // Statistics & History
  analytics: EcosystemAnalytics;
  historyTimer: number;

  // Story & Family (persisted with saves)
  journal?: JournalEntry[];  // capped ring buffer
  lineage?: LineageNode[];   // capped ancestry registry
  clans?: Clan[];            // capped cultural registry
  structures?: Structure[];  // settlements
  relations?: ClanRelation[]; // diplomacy between clans
  devotion: Devotion;        // the player's faith and fear, fed by the world
  powers?: string[];         // devotion powers bought this world (see engine/powers.ts)
}

// ─── Zustand store (command bus only — zero simulation state) ─────────────────
export type GodTool = 'POINTER' | 'SMITE' | 'HEAL' | 'FEED' | 'LURE' | 'GRAB' | 'CLONE' | 'THICKET' | 'BLOOM' | 'BLESS' | 'DREAD';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

type CameraMode = 'FREE' | 'TRACKING';

export interface UIStore {
  activeTool:      GodTool;
  setActiveTool:   (tool: GodTool) => void;

  // Selection UI
  selectedCreatureId: string | null;
  setSelectedCreatureId: (id: string | null) => void;
  /** The inspected settlement building; mutually exclusive with a creature. */
  selectedStructureId: string | null;
  setSelectedStructureId: (id: string | null) => void;

  // Camera Mode
  cameraMode:      CameraMode;
  setCameraMode:   (mode: CameraMode) => void;
  // We use this to force the camera logic to snap/zoom appropriately when buttons are clicked
  targetZoom:      number;
  setTargetZoom:   (zoom: number) => void;
  
  // Camera Panning
  keys: { up: boolean; down: boolean; left: boolean; right: boolean };
  setKeys: (keys: Partial<{ up: boolean; down: boolean; left: boolean; right: boolean }>) => void;
  panSpeed: number;

  isPanelOpen:     boolean;
  openPanel:       () => void;
  closePanel:      () => void;

  isTutorialOpen:  boolean;
  openTutorial:    () => void;
  closeTutorial:   () => void;

  isOnboardingOpen: boolean;
  openOnboarding:   () => void;
  closeOnboarding:  () => void;

  isStatsOpen: boolean;
  openStats: () => void;
  closeStats: () => void;

  isWorldMapOpen: boolean;
  openWorldMap: () => void;
  closeWorldMap: () => void;

  isPauseMenuOpen:  boolean;
  openPauseMenu:    () => void;
  closePauseMenu:   () => void;

  /** Clean-view photo mode: the HUD hides and the world pauses for a shot. */
  isPhotoMode:      boolean;
  openPhotoMode:    () => void;
  closePhotoMode:   () => void;

  /** The rewind scrubber is open; the world pauses while it is. */
  isTimelineOpen:   boolean;
  openTimeline:     () => void;
  closeTimeline:    () => void;

  /** Another tab owns the running world; this one is paused and read-only. */
  isTabBlocked:     boolean;
  setTabBlocked:    (blocked: boolean) => void;

  confirmDialog: { message: string; onConfirm: () => void; onCancel?: () => void } | null;
  requestConfirm: (message: string, onConfirm: () => void, onCancel?: () => void) => void;
  closeConfirm: () => void;
}

export interface EngineStore {
  timeScale:       number;
  previousTimeScale: number;
  setTimeScale:    (scale: number) => void;

  // Save System
  activeSaveSlot:  string | null;
  setActiveSaveSlot: (slot: string | null) => void;
  pendingMapName:  string | null;
  setPendingMapName: (name: string | null) => void;
  saveStatus:      SaveStatus;
  setSaveStatus:   (status: SaveStatus) => void;


  pendingCreature: PendingCreature | null;
  queueCreature:   (c: PendingCreature) => void;
  clearQueue:      () => void;

  // Which title-screen menu to open when the world closes (in-world signposting).
  pendingTitleMenu: 'SCENARIOS' | null;
  setPendingTitleMenu: (menu: 'SCENARIOS' | null) => void;
}

export interface SettingsStore {
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  uiScale: number;
  /** Accessibility modes, applied as classes on the app container. */
  largeText: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  colorBlindSafe: boolean;
  readAloud: boolean;
  /** Plain-language copy for younger players (jargon gets a simple phrase). */
  simpleWords: boolean;
  setSettings: (settings: Partial<{
    masterVolume: number;
    sfxVolume: number;
    musicVolume: number;
    uiScale: number;
    largeText: boolean;
    highContrast: boolean;
    reducedMotion: boolean;
    colorBlindSafe: boolean;
    readAloud: boolean;
    simpleWords: boolean;
  }>) => void;
}

// ─── What the creation panel hands off on "Release" ──────────────────────────
export interface Decal {
  type: 'EYE' | 'MOUTH';
  style: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

export interface PendingCreature {
  drawingData: string;
  name:        string;
  size:        CreatureSize;
  movement:    MovementType;
  diet:        DietType;
  decals:      Decal[];
  /** Shape analysis of the drawing, folded into the stats on spawn. */
  inkStats?:   InkAnalysis;
  bakedSprites?: {
    IDLE: string;
    SLEEPING: string;
    EATING: string;
    FIGHTING: string;
  };
}

/** Shape analysis of a creature drawing. */
export interface InkAnalysis {
  /** Non-transparent pixels. */
  inkVolume: number;
  /** Bounding-box width / height of the drawn pixels (1 when empty). */
  inkRatio: number;
  /** Drawn pixels as a fraction of the analysed canvas. */
  coverage: number;
}
