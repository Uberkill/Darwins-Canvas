import type { CreatureSize } from '../types';

export const CAMERA_TILT = 0.4; // 2.5D projection multiplier

/**
 * Upper bound for the canvas backing-store density.
 * Phones commonly report DPR 3, which makes the main and lighting canvases
 * nine times the CSS-pixel fill cost for no visible benefit.
 */
export const MAX_RENDER_DPR = 2;

export const getRenderDpr = (): number => {
  if (typeof window === 'undefined') return 1;
  return Math.min(window.devicePixelRatio || 1, MAX_RENDER_DPR);
};

const BASE_WORLD_AREA = 1920 * (1080 / CAMERA_TILT);

export const getWorldWidth = (): number => {
  if (typeof window === 'undefined') return 1920;
  let aspect = window.innerWidth / (window.innerHeight / CAMERA_TILT);
  aspect = Math.max(0.5, Math.min(2.0, aspect));
  const h = Math.sqrt(BASE_WORLD_AREA / aspect);
  return h * aspect;
}

export const getWorldHeight = (): number => {
  if (typeof window === 'undefined') return 1080 / CAMERA_TILT;
  let aspect = window.innerWidth / (window.innerHeight / CAMERA_TILT);
  aspect = Math.max(0.5, Math.min(2.0, aspect));
  return Math.sqrt(BASE_WORLD_AREA / aspect);
}

// ─── 2.5D Depth Illusion ────────────────────────────────────────────────────
// Entities near the top of the map (y≈0, "far") render at DEPTH_SCALE_FAR.
// Entities near the bottom (y≈worldHeight, "near") render at DEPTH_SCALE_NEAR.
// This fakes a perspective camera: things far away look smaller.
// NOTE: These are VISUAL-ONLY multipliers. Physics hitboxes are unchanged.
export const DEPTH_SCALE_FAR  = 0.65; // 35% smaller at the horizon
export const DEPTH_SCALE_NEAR = 1.10; // 10% larger in the foreground

// ─── Directional Shadow (DST-style sun from upper-left) ─────────────────────
// Shadow is cast offset from the creature's feet, selling the 3D ground plane.
// Offset Y must be 0, otherwise the creature looks like it is floating in 2.5D space!
export const SHADOW_OFFSET_X =  4; // px right
export const SHADOW_OFFSET_Y =  0; // MUST BE 0 so shadow touches the feet

// ─── Creature base render size ────────────────────────────────────────────────
// MEDIUM creature renders at 80×80 px in the ecosystem.
// SMALL = 40×40 px (renderScale 0.5) | LARGE = 160×160 px (renderScale 2.0)
export const GAME_VERSION = `v${__APP_VERSION__} Alpha`;
export const BASE_RENDER_SIZE = 80; // px

// ─── Creature stats by size ───────────────────────────────────────────────────
export const BASE_SPEED        = 80;  // px/second for MEDIUM
export const STARTING_HUNGER   = 80;  // all creatures start at 80%

export const SIZE_STATS: Record<CreatureSize, {
  speedMultiplier:       number;
  hungerDrainMultiplier: number;
  renderScale:           number;
  healthMultiplier:      number;
  damageMultiplier:      number;
}> = {
  SMALL:  { speedMultiplier: 2.0, hungerDrainMultiplier: 0.5, renderScale: 0.5, healthMultiplier: 0.5, damageMultiplier: 0.5 },
  MEDIUM: { speedMultiplier: 1.0, hungerDrainMultiplier: 1.0, renderScale: 1.0, healthMultiplier: 1.0, damageMultiplier: 1.0 },
  LARGE:  { speedMultiplier: 0.5, hungerDrainMultiplier: 2.0, renderScale: 2.0, healthMultiplier: 2.0, damageMultiplier: 2.0 },
};

// ─── Diet-Specific Tuning ─────────────────────────────────────────────────────
export const HERBIVORE_BASE_HUNGER_DRAIN = 2.5; // 40 seconds to starve
export const CARNIVORE_BASE_HUNGER_DRAIN = 1.5; // ~66 seconds to starve (Stamina/Endurance buff)
export const OMNIVORE_BASE_HUNGER_DRAIN  = 2.3;  // Slightly more efficient than herbivore — opportunistic feeders

// ─── Health & Combat Stats ────────────────────────────────────────────────────
export const BASE_HEALTH = 100;
export const PASSIVE_HEAL_RATE = 10.0; // HP/sec regenerated if hunger > 80
export const STARVATION_DAMAGE = 5.0; // HP/sec lost if hunger <= 0

export const HERBIVORE_BASE_DAMAGE = 2.0;  // Weak
export const OMNIVORE_BASE_DAMAGE  = 5.0; // Moderate
export const CARNIVORE_BASE_DAMAGE = 24.0;  // ~4s kill window on base prey — prey can flee if they detect early

// Exhaustion multipliers applied during specific BehaviorStates
export const FLEEING_HUNGER_MULTIPLIER = 1.0; // Handled by Stamina now
export const HUNTING_HUNGER_MULTIPLIER = 1.0;

// ─── Population limits ────────────────────────────────────────────────────────
const BASE_AREA = 1920 * (1080 / CAMERA_TILT); // Scaled for 2.5D physical depth
/**
 * Creature caps stop growing past 3x. The fixed step is linear in creature
 * count (the scale probe in docs/CIVILIZATION_ROADMAP.md measured ~4.3 ms per
 * frame at 1000), so a bigger map gives each creature more room instead of
 * raising the ceiling. 3x is unchanged at 250/100/25/25 x 9.
 */
const MAX_CAP_AREA_RATIO = 9;
const cappedAreaRatio = (w: number, h: number) => Math.min(MAX_CAP_AREA_RATIO, (w * h) / BASE_AREA);

export const getGlobalPopulationCap = (w: number, h: number) => Math.floor(250 * cappedAreaRatio(w, h));
export const getHerbivorePopulationCap = (w: number, h: number) => Math.floor(100 * cappedAreaRatio(w, h));
export const getCarnivorePopulationCap = (w: number, h: number) => Math.floor(25 * cappedAreaRatio(w, h));
export const getOmnivorePopulationCap = (w: number, h: number) => Math.floor(25 * cappedAreaRatio(w, h));

// ─── Plant constants ──────────────────────────────────────────────────────────
export const getPlantCap = (w: number, h: number) => Math.floor(100 * cappedAreaRatio(w, h));
export const getPlantSpawnRate = (w: number, h: number) => {
  const areaRatio = (w * h) / BASE_AREA;
  return 0.3 / Math.max(0.1, areaRatio);
};
export const PLANT_GROWTH_RATE  = 0.4;  // growthStage increase per second (0→1 in ~2.5s)
export const PLANT_WOBBLE_SPEED = 1.2;  // radians/second for organic sway

// ─── Collision & Senses ───────────────────────────────────────────────────────
export const CARNIVORE_EAT_RANGE = 35;  // px
export const HERBIVORE_EAT_RANGE = 25;  // px
export const SIGHT_RADIUS        = 400; // px
export const MAX_STEERING_FORCE  = 120; // max velocity change per second

// ─── Reproduction ─────────────────────────────────────────────────────────────
export const HERBIVORE_REPRO_THRESHOLD = 75;
/** Carnivores stop hunting once this well fed. Lowered from 85: the closed
 * ecosystem probe showed herbivores living ~2x longer before collapsing. */
export const CARNIVORE_HUNT_HUNGER = 60;export const HERBIVORE_REPRO_COOLDOWN  = 15; 
export const CARNIVORE_REPRO_THRESHOLD = 75;
export const CARNIVORE_REPRO_COOLDOWN  = 45;
export const OMNIVORE_REPRO_THRESHOLD  = 85;
export const OMNIVORE_REPRO_COOLDOWN   = 30;

export const HERBIVORE_REPRO_CHANCE = 0.05; // 5% chance per eligible second
export const CARNIVORE_REPRO_CHANCE = 0.008; // 0.8% chance per eligible second
export const OMNIVORE_REPRO_CHANCE  = 0.030; // 3.0% — doubled to sustain viable mid-tier population
export const REPRO_SPAWN_OFFSET     = 65;    // px away from parent

// ─── Hopper movement ──────────────────────────────────────────────────────────
export const HOP_HEIGHT         = 80;   // max Z elevation in px (upward)
export const HOP_SPEED          = 3.5;  // radians/second for sine wave
export const HOP_PAUSE_DURATION = 0.5;  // seconds between hops

// ─── Pacer movement ───────────────────────────────────────────────────────────
export const PACER_MOVE_DURATION  = 1.5; // seconds of burst
export const PACER_PAUSE_DURATION = 2.0; // seconds of pause



// ─── Sleep & Circadian Rhythm ────────────────────────────────────────────────
export const CARNIVORE_CATNAP_HUNGER = 95;      // carnivores only catnap when nearly full
export const HERBIVORE_NIGHT_SLEEP_HUNGER = 30;  // starving creatures don't sleep
export const SLEEPING_HUNGER_DRAIN_MULTIPLIER = 0.35;

// ─── Stamina & Combat Dynamics ───────────────────────────────────────────────
export const MAX_STAMINA = 100;
export const STAMINA_DRAIN_RATE = 15; // 6.7 seconds of pursuit before exhaustion
export const STAMINA_REGEN_RATE = 15; // symmetric 6.7s recovery between hunts
export const EXHAUSTION_SPEED_PENALTY = 0.5; // 50% slower when stamina is 0

export const LUNGE_DURATION = 2.5;          // seconds — longer burst to close the gap
export const LUNGE_COOLDOWN = 3.5;          // seconds — shorter cooldown between attempts
export const LUNGE_SPEED_MULTIPLIER = 2.5;  // 150% faster burst

// ─── Courtship & Society ─────────────────────────────────────────────────────
export const COURTSHIP_RADIUS = 250;        // px within which a mate can be found
export const COURTSHIP_DURATION = 3.0;      // seconds of dancing before a birth
export const BOND_REUNION_RADIUS = 500;     // bonded partners find each other further out
export const CARE_DURATION = 20;            // seconds a parent watches its newborn
export const GRIEF_DURATION = 10;           // seconds of mourning after a mate dies
export const SPEECH_COOLDOWN = 10;          // seconds between a creature's speech bubbles
export const SPEECH_DURATION = 3;           // seconds a speech bubble stays up
export const ALARM_RADIUS = 150;            // px a predator alarm call reaches

// ─── Macro Systems (Day/Night & Weather) ─────────────────────────────────────
export const DAY_NIGHT_CYCLE_DURATION = 120; // 120 real seconds for a full 24h cycle (1 min day, 1 min night)

/** Level at which a creature becomes eligible for the Evolution Lab. */
export const APEX_LEVEL = 10;
/** Level at which a creature is a boss: aura, HUD and journal milestone. */
export const BOSS_LEVEL = 5;
/** Maximum painted pixels allowed when evolving a creature. */
export const EVOLUTION_INK_BUDGET = 6000;
export const NIGHT_SIGHT_PENALTY = 0.4; // 60% reduction in sight radius

// ─── Habitat pressure (grass feeds, rock costs) ──────────────────────────────
export const GRASS_GRAZE_HUNGER_GAIN = 0.25;   // hunger/second recovered while on grass
export const ROCK_EXPOSURE_HUNGER_DRAIN = 0.2; // extra hunger/second while on rock

export const WEATHER_CYCLE_DURATION = 120; // 120 seconds per weather shift
export const RAIN_PLANT_SPAWN_MULTIPLIER = 2.0; // 2x plants
export const DROUGHT_PLANT_SPAWN_MULTIPLIER = 0.5; // half plants

// ─── Decal Stats ─────────────────────────────────────────────────────────────
export const DECAL_STATS: Record<string, { desc: string, stats: { label: string, value: string, isGood: boolean }[] }> = {
  'CARNIVORE_EYE': { desc: 'Piercing gaze for tracking prey.', stats: [{ label: 'Sight', value: '+15%', isGood: true }, { label: 'Bravery', value: '+10%', isGood: true }] },
  'HERBIVORE_EYE': { desc: 'Wide angle for spotting predators.', stats: [{ label: 'Sight', value: '+20%', isGood: true }, { label: 'Speed', value: '+5%', isGood: true }] },
  'INSECT_EYE': { desc: 'Incredible peripheral vision, but easily startled.', stats: [{ label: 'Sight', value: '+30%', isGood: true }, { label: 'Bravery', value: '-15%', isGood: false }] },
  'NOCTURNAL_EYE': { desc: 'Excellent vision in the dark.', stats: [{ label: 'Sight', value: '+25%', isGood: true }, { label: 'Energy', value: '-5%', isGood: false }] },
  'AQUATIC_EYE': { desc: 'Moist eyes that reduce energy drain slightly.', stats: [{ label: 'Sight', value: '+10%', isGood: true }, { label: 'Energy', value: '+5%', isGood: true }] },
  'CARNIVORE_JAW': { desc: 'Sharp teeth for tearing flesh.', stats: [{ label: 'Damage', value: '+30%', isGood: true }, { label: 'Energy', value: '-10%', isGood: false }] },
  'BEAK': { desc: 'Lightweight aerodynamic jaw.', stats: [{ label: 'Speed', value: '+15%', isGood: true }, { label: 'Damage', value: '-5%', isGood: false }] },
  'HERBIVORE_JAW': { desc: 'Flat molars for efficient chewing.', stats: [{ label: 'Energy', value: '+5%', isGood: true }, { label: 'Speed', value: '-5%', isGood: false }] },
  'PROBOSCIS': { desc: 'Long tube for sipping nectar.', stats: [{ label: 'Energy', value: '+8%', isGood: true }, { label: 'Damage', value: '-8%', isGood: false }] },
  'BALEEN': { desc: 'Filter feeding apparatus.', stats: [{ label: 'Energy', value: '+10%', isGood: true }, { label: 'Speed', value: '-8%', isGood: false }] },
  'THERMAL_EYE': { desc: 'Senses body heat through cover.', stats: [{ label: 'Sight', value: '+18%', isGood: true }, { label: 'Bravery', value: '+5%', isGood: true }] },
  'TUSK_JAW': { desc: 'Heavy tusks for a decisive bite.', stats: [{ label: 'Damage', value: '+20%', isGood: true }, { label: 'Speed', value: '-5%', isGood: false }] },
};

// ─── Trait Stats ─────────────────────────────────────────────────────────────
export const TRAIT_STATS: Record<string, { desc: string, stats: { label: string, value: string, isGood: boolean }[] }> = {
  // Size
  'SMALL':  { desc: 'Tiny and evasive.', stats: [{ label: 'Speed', value: '+100%', isGood: true }, { label: 'Energy', value: '+50%', isGood: true }, { label: 'Health', value: '-50%', isGood: false }, { label: 'Damage', value: '-50%', isGood: false }] },
  'MEDIUM': { desc: 'A perfectly balanced organism.', stats: [] },
  'LARGE':  { desc: 'Mighty and resilient.', stats: [{ label: 'Health', value: '+100%', isGood: true }, { label: 'Damage', value: '+100%', isGood: true }, { label: 'Speed', value: '-50%', isGood: false }, { label: 'Energy', value: '-100%', isGood: false }] },
  // Movement
  'CRAWLER': { desc: 'Steady and predictable movement.', stats: [] },
  'HOPPER':  { desc: 'Jumps to avoid attacks and obstacles.', stats: [] },
  'PACER':   { desc: 'Moves in extremely fast, short bursts.', stats: [] },
  // Diet
  'HERBIVORE': { desc: 'Eats plants peacefully.', stats: [{ label: 'Base Damage', value: String(HERBIVORE_BASE_DAMAGE), isGood: false }] },
  'OMNIVORE':  { desc: 'Eats plants and scavenges.', stats: [{ label: 'Base Damage', value: String(OMNIVORE_BASE_DAMAGE), isGood: true }] },
  'CARNIVORE': { desc: 'Hunts other creatures for food.', stats: [{ label: 'Base Damage', value: String(CARNIVORE_BASE_DAMAGE), isGood: true }] },
};
