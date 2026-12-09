import { Bug, Zap, FileText } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export type PatchNoteType = 'feature' | 'bugfix' | 'performance';

export interface PatchNote {
  id: string;
  type: PatchNoteType;
  title: string;
  description: string;
}

export const getIconForType = (type: PatchNoteType): { icon: LucideIcon, color: string } => {
  switch (type) {
    case 'feature':
      return { icon: FileText, color: '#56B6C2' };
    case 'bugfix':
      return { icon: Bug, color: '#E06C75' };
    case 'performance':
      return { icon: Zap, color: '#facc15' };
  }
};

export const PATCH_NOTES: PatchNote[] = [
  {
    id: 'layer-controls',
    type: 'feature',
    title: 'Layer Controls',
    description: 'Selected eyes and mouths can be sent backward or brought forward, and Mirror now mirrors fills as well as strokes.'
  },
  {
    id: 'clearer-settings',
    type: 'bugfix',
    title: 'Clearer Settings',
    description: 'Volume sliders show their percentage, and tapping a colour you cannot afford yet tells you how much RP it needs.'
  },
  {
    id: 'hands-on-parts',
    type: 'feature',
    title: 'Hands-On Parts',
    description: 'Eyes and mouths are now editable: tap a part to select it, drag to move it, and use the bin to remove it. The eraser erases parts too, and the details panel shows every part\'s stats and DNA cost before you place it.'
  },
  {
    id: 'mirror-drawing',
    type: 'feature',
    title: 'Mirror Drawing',
    description: 'Flip on Mirror in the drawing tools to paint, erase and stamp both sides of your creature at once.'
  },
  {
    id: 'steady-drawing-canvas',
    type: 'bugfix',
    title: 'Steady Drawing Canvas',
    description: 'Opening an eye or mouth style no longer resizes the drawing area - the tools column stays put while you browse.'
  },
  {
    id: 'shoreline-escape',
    type: 'bugfix',
    title: 'No More Shoreline Loops',
    description: 'Creatures no longer wade back and forth at the water edge chasing prey they cannot reach, and drowning creatures no longer exhaust themselves swimming for shore.'
  },
  {
    id: 'event-atmosphere',
    type: 'feature',
    title: 'The World Reacts',
    description: 'Acts of God now colour the world and shake the camera: ember-orange meteors, a sickly green plague, blossom-pink blooms, sky-blue migrations and an icy cold snap - each with an impact flash.'
  },
  {
    id: 'elderly-render',
    type: 'performance',
    title: 'Smoother Old Age',
    description: 'Elderly creatures are drawn with a cheaper fade, removing a per-creature canvas filter that could stutter on phones.'
  },
  {
    id: 'field-guide-expanded',
    type: 'feature',
    title: 'Field Guide, Rewritten',
    description: 'The Field Guide now covers everything added this year: social life, Expeditions, the Field Journal and lineage, milestones and Research Points, world events and the Director - plus a Controls chapter and a help shortcut (H).'
  },
  {
    id: 'help-everywhere',
    type: 'feature',
    title: 'Help Everywhere',
    description: 'The Field Guide can be opened from the title screen and the pause menu, not just the in-game header.'
  },
  {
    id: 'ui-scale-title',
    type: 'bugfix',
    title: 'UI Scale on the Title Screen',
    description: 'At larger UI scales the title screen and its menus were scaled twice, overflowing the screen. They now scale exactly once, like the rest of the interface.'
  },
  {
    id: 'mobile-pause-scroll',
    type: 'bugfix',
    title: 'Pause Menu on Short Screens',
    description: 'On phones in landscape the pause menu could grow taller than the screen, hiding Resume and Save & Quit. Its content now scrolls.'
  },
  {
    id: 'mood-icons',
    type: 'bugfix',
    title: 'Mood Icons',
    description: 'The hover tooltip now shows icons for every mood - joy, love and grief were falling back to a generic face.'
  },
  {
    id: 'family-bonds',
    type: 'feature',
    title: 'Family Bonds',
    description: 'Mated pairs stay bonded and prefer each other, and new parents hover around their baby for a while. Losing a partner leaves a visible grief.'
  },
  {
    id: 'courtship',
    type: 'feature',
    title: 'Love in the Terrarium',
    description: 'Well-fed adult creatures now court: they dance around each other and a baby carrying both parents\' traits is born. Close relatives never pair up, and lone creatures still bud.'
  },
  {
    id: 'expression',
    type: 'feature',
    title: 'Talking Creatures',
    description: 'Speech bubbles show what creatures are thinking, new moods (joy, love, grief) appear in the inspector, and a creature that spots a predator warns its herd.'
  },
  {
    id: 'smarter-creatures',
    type: 'feature',
    title: 'Smarter Creatures',
    description: 'Hungry creatures remember where food was and see further when starving. They commit to a hunt, never waste a meal they cannot eat, and swim for shore when they fall in water.'
  },
  {
    id: 'water-escape',
    type: 'bugfix',
    title: 'Creatures Escape Water',
    description: 'Creatures that wandered into lakes used to drown helplessly. They now swim for the nearest shore, and extinct predators are replaced by a founding pair instead of a lone hunter.'
  },
  {
    id: 'living-start',
    type: 'feature',
    title: 'A Living Start',
    description: 'New terrariums now begin with a small cast of creatures and plants, so there is life to watch the moment you arrive - and your own creations join it.'
  },
  {
    id: 'early-milestones',
    type: 'feature',
    title: 'Early Milestones',
    description: 'First Life, First Meal and New Generation join First Blood, so your first Research Points arrive in your first session.'
  },
  {
    id: 'expeditions-shortcut',
    type: 'feature',
    title: 'Expeditions Shortcut',
    description: 'Jump straight to Expeditions from the pause menu - and the Director will point you there after a few minutes in the sandbox.'
  },
  {
    id: 'continue-expeditions',
    type: 'feature',
    title: 'Continue Your Expeditions',
    description: 'A running expedition can now be saved into one of your three slots from the pause menu, then reloaded later as a normal sandbox world.'
  },
  {
    id: 'acts-of-god',
    type: 'feature',
    title: 'Acts of God',
    description: 'Meteors, plagues, blooms, migration waves and cold snaps now shake up long-running terrariums, always with a five-second warning. Every event is written to your Field Journal.'
  },
  {
    id: 'director',
    type: 'feature',
    title: 'The Director',
    description: 'A gentle narrator spots what matters - a starving creature, a collapsing food chain, a drought - and offers a tip. Tips never pause the game and can be dismissed.'
  },
  {
    id: 'habitat-pressure',
    type: 'feature',
    title: 'Habitat Pressure',
    description: 'Grass now feeds creatures slightly while they stand on it, and rock is exposed and costly. Where your creatures live now matters for survival.'
  },
  {
    id: 'collection-sets',
    type: 'feature',
    title: 'Darwinpedia Sets',
    description: 'Your collection now tracks completion sets for diets, movement types, sizes and all 27 species combinations. Complete a set to earn its badge.'
  },
  {
    id: 'research-points',
    type: 'feature',
    title: 'Research Points',
    description: 'Earn RP from milestones and expedition wins, then spend them in the drawing lab on new colours. Your balance is shown on the Trophy Shelf and the palette.'
  },
  {
    id: 'expeditions',
    type: 'feature',
    title: 'Expeditions',
    description: 'Challenge runs from the title screen: survive a drought, raise an apex hunter, or hold a balanced ecosystem. Each has its own rules, score and best record.'
  },
  {
    id: 'daily-terrarium',
    type: 'feature',
    title: 'Daily Terrarium',
    description: 'One seeded expedition per day, the same world for everyone. Your terrain, spawns and creatures replay identically - chase your best score.'
  },
  {
    id: 'milestones',
    type: 'feature',
    title: 'Milestones & Trophy Shelf',
    description: 'Earn achievements for the big moments - first kill, an apex creature, a balanced world, surviving a drought - and collect them on a shelf in the Darwinpedia.'
  },
  {
    id: 'biodiversity-grade',
    type: 'feature',
    title: 'Biodiversity Grade',
    description: 'A live S-D grade in the HUD shows how varied your ecosystem is. Mix diets, movement types and sizes to raise it, and watch the new Diversity graph.'
  },
  {
    id: 'graph-scrubber',
    type: 'feature',
    title: 'Graph Scrubbing',
    description: 'Hover or drag across the analytics graph to read exact values for any second, with your journal events marked on the timeline.'
  },
  {
    id: 'field-journal',
    type: 'feature',
    title: 'Field Journal',
    description: 'The pause menu now keeps a journal of your terrarium: kills, extinctions, migrations, weather and your own god-tool actions. Tap an entry to jump to the creature if it is still alive.'
  },
  {
    id: 'lineage',
    type: 'feature',
    title: 'Family Trees',
    description: 'Selecting a creature now shows its ancestors and how many living descendants it has. Lineages survive in your save file.'
  },
  {
    id: 'postcard',
    type: 'feature',
    title: 'Terrarium Postcards',
    description: 'Turn your ecosystem into a shareable image from the pause menu, complete with its population counts and biodiversity grade.'
  },
  {
    id: 'pinch-to-zoom',
    type: 'feature',
    title: 'Pinch to Zoom',
    description: 'On phones and tablets, pinch with two fingers to zoom the terrarium and drag to pan. The camera buttons still work for precise control.'
  },
  {
    id: 'keyboard-shortcuts',
    type: 'feature',
    title: 'Keyboard Shortcuts',
    description: 'Press 1-7 to switch god tools and Space to pause or resume the simulation. Tooltips now show the matching key.'
  },
  {
    id: 'save-backup',
    type: 'feature',
    title: 'Back Up Your Ecosystems',
    description: 'The pause menu can export any save as a file and import it back, so you can move ecosystems between browsers or keep a backup.'
  },
  {
    id: 'save-status',
    type: 'bugfix',
    title: 'Autosave Status',
    description: 'A small indicator shows when the game is saving, when it succeeded, and - importantly - if autosave failed, so silent data loss is visible.'
  },
  {
    id: 'tablet-play',
    type: 'feature',
    title: 'Tablet Portrait Play',
    description: 'On tablets, rotating to portrait now offers a "Play Anyway" option instead of blocking the game. Phones still ask you to rotate.'
  },
  {
    id: 'touch-targets',
    type: 'bugfix',
    title: 'Bigger Touch Targets',
    description: 'Touch controls are now at least 44px on phones and tablets, and the browser\'s own zoom is no longer disabled.'
  },
  {
    id: 'super-fast-3x',
    type: 'performance',
    title: 'Super Fast 3x Speed',
    description: 'We fixed a massive lag issue that happened when running the game at 2x and 3x speeds with lots of creatures. The game now runs incredibly smooth even during huge population booms.'
  },
  {
    id: 'perfect-ui-scaling',
    type: 'bugfix',
    title: 'Perfect UI Scaling',
    description: 'Fixed an issue where menus and stats panels would break out of the screen when scaling up the UI. Everything will now perfectly fit your screen no matter how large you make it.'
  },
  {
    id: 'creature-lab-cursor',
    type: 'bugfix',
    title: 'Creature Lab Cursor Fix',
    description: 'Squashed an annoying bug where the drawing brush would drift away from your mouse when the UI scale was increased. Your brush is now perfectly accurate again!'
  },
  {
    id: 'zero-hiccup-cleanup',
    type: 'performance',
    title: 'Zero Hiccup Cleanup',
    description: 'Changed how the engine cleans up dead plants and meat. The game no longer pauses or stutters when a lot of things happen at once on the screen.'
  }
];
