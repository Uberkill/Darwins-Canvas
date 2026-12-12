import { useRef, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  X, Brush, Eye, Zap,
  Leaf, Drumstick, Utensils,
  Dna, Route, Orbit,
  Flame, Hand, Droplets,
  Sun, Moon, CloudRain, Activity, Swords, Hourglass, RefreshCw,
  Book, BookOpen, Star, Download, Target, Heart, Users, Compass, Trophy,
  Sparkles, Globe2, CloudLightning, MousePointer2,
} from 'lucide-react'
import './TutorialModal.css'
import { useUIStore } from '../store/useUIStore';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useEscapeKey } from '../hooks/useEscapeKey';

type Tab = 'QUICKSTART' | 'GUIDE'

type ChapterId =
  | 'DRAWING' | 'DIETS' | 'EVOLUTION' | 'TOOLS' | 'WEATHER' | 'COMBAT'
  | 'LIFECYCLE' | 'SOCIAL' | 'COLLECTION' | 'RESEARCH' | 'PROGRESS'
  | 'EXPEDITIONS' | 'JOURNAL' | 'CONTROLS'

interface GuideTopic {
  icon: LucideIcon
  color?: string
  title: string
  body: string
}

interface GuideChapter {
  id: ChapterId
  label: string
  icon: LucideIcon
  title: string
  topics: GuideTopic[]
}

/**
 * The Field Guide is data, not JSX: a new mechanic means one new entry here.
 * Keep the copy player-facing (short, warm, no internal jargon).
 */
const CHAPTERS: GuideChapter[] = [
  {
    id: 'DRAWING', label: 'Drawing Life', icon: Brush, title: 'Drawing Life',
    topics: [
      {
        icon: Route, title: 'Size & Speed',
        body: 'Small creatures zoom around like crazy but are super squishy! Giant creatures are slow-moving tanks that can survive almost anything. Hover over the buttons to check their exact stats.',
      },
      {
        icon: Brush, title: 'Traits & Decals',
        body: 'Size, movement and diet set your creature\'s base stats, and decals add bonuses on top - each part costs 1 DNA point, and you can spend at most 10. Tap a part to grab it, drag to move it, and use the bin to remove it (the eraser works too). The details panel shows what each part does before you place it.',
      },
    ],
  },
  {
    id: 'DIETS', label: 'Diets', icon: Drumstick, title: 'Diets & Survival',
    topics: [
      {
        icon: Leaf, title: 'Herbivores',
        body: 'Peaceful plant eaters. They just chill and munch on grass all day, so they don\'t get hungry too fast.',
      },
      {
        icon: Drumstick, title: 'Carnivores',
        body: 'Fierce meat eaters! They have to hunt to survive and get hungry super fast. Watch out for their jumping attacks!',
      },
      {
        icon: Utensils, title: 'Omnivores',
        body: 'They\'ll eat anything! Plants, meat, whatever is around. They are the ultimate survivors.',
      },
    ],
  },
  {
    id: 'EVOLUTION', label: 'Evolution', icon: Dna, title: 'Evolution & Family',
    topics: [
      {
        icon: Orbit, title: 'Mutations',
        body: 'When creatures have babies, the kids might look and act a bit different! Only the strongest survive to pass on their genes.',
      },
      {
        icon: Heart, title: 'Budding & Mating',
        body: 'Well-fed adults court a partner with a dance, and the baby inherits traits blended from both parents. Close relatives never pair up. With no partner around, a lone creature simply buds a copy of itself - the population always survives.',
      },
      {
        icon: Sparkles, title: 'Boss Monsters!',
        body: 'As your creatures eat and hunt, they earn XP. When they hit Level 5, they turn into massive glowing Bosses with crazy high stats! If they survive past Level 10, they start living way longer too!',
      },
    ],
  },
  {
    id: 'TOOLS', label: 'God Tools', icon: Zap, title: 'God Tools',
    topics: [
      {
        icon: Flame, color: 'var(--color-primary)', title: 'Smite',
        body: 'ZAP! Strike a creature with lightning to deal huge damage and scare them away!',
      },
      {
        icon: Droplets, color: 'var(--color-secondary)', title: 'Feed',
        body: 'Drop a magical plant from the sky to save a starving creature.',
      },
      {
        icon: Heart, color: 'var(--color-tertiary)', title: 'Heal',
        body: 'Patch up a wounded favourite - but healing is a nudge, not a miracle. It can\'t outrun a hungry predator forever.',
      },
      {
        icon: Hand, color: 'var(--color-tertiary)', title: 'Grab',
        body: 'Pick up a creature and move them away from danger (or drop them right in front of a hungry carnivore!).',
      },
      {
        icon: Star, color: 'var(--color-blue)', title: 'Lure',
        body: 'Drop a glowing lure and nearby creatures are drawn toward it - perfect for gathering a crowd or steering animals away from a corner.',
      },
      {
        icon: RefreshCw, color: 'var(--color-text-muted)', title: 'Clone',
        body: 'Instantly copy a creature - same drawing, same stats - to experiment with a lineage or boost a tiny population.',
      },
    ],
  },
  {
    id: 'WEATHER', label: 'Weather & Events', icon: CloudRain, title: 'Weather & the World',
    topics: [
      {
        icon: Moon, color: 'var(--color-secondary)', title: 'Day & Night',
        body: 'When the sun sets, visibility drops! Herbivores sleep in the dark, and Carnivores catnap during the day to save energy.',
      },
      {
        icon: Sun, color: 'var(--color-primary)', title: 'Seasons',
        body: 'Rain floods the ecosystem with massive plant growth, while Droughts cause extreme scarcity and mass starvation.',
      },
      {
        icon: CloudLightning, color: 'var(--color-blue)', title: 'Acts of God',
        body: 'Long-running terrariums live through meteors, plagues, blooms, migration waves and cold snaps. Every event is telegraphed five seconds ahead and written into your Field Journal.',
      },
      {
        icon: Sparkles, color: 'var(--color-tertiary)', title: 'The Director',
        body: 'A gentle narrator watches your world: it points out a starving creature, a collapsing food chain or a drought, and suggests what to try next. Its tips never pause the game and can be dismissed.',
      },
      {
        icon: Leaf, color: 'var(--color-secondary)', title: 'Habitat Pressure',
        body: 'Where a creature lives matters: standing on grass slowly feeds it, while exposed rock is costly. Herd your creatures into good terrain.',
      },
    ],
  },
  {
    id: 'COMBAT', label: 'Combat', icon: Activity, title: 'Combat & Stamina',
    topics: [
      {
        icon: Activity, title: 'Exhaustion',
        body: 'Running and hunting drains a creature\'s stamina. If stamina hits 0, they suffer a severe 50% speed penalty until they rest.',
      },
      {
        icon: Swords, color: 'var(--color-primary)', title: 'Apex Predator Lunge',
        body: 'Carnivores can burst forward for 2.5x speed and deal double damage on impact, at the cost of massive stamina drain.',
      },
      {
        icon: Users, color: 'var(--color-secondary)', title: 'Alarm Calls',
        body: 'A creature that spots a predator can call out, warning its neighbours and scattering the herd. Watch the speech bubbles right before a panic.',
      },
    ],
  },
  {
    id: 'LIFECYCLE', label: 'Circle of Life', icon: Hourglass, title: 'The Circle of Life',
    topics: [
      {
        icon: Hourglass, title: 'Aging & Senescence',
        body: 'Creatures don\'t live forever! Once they pass their maximum lifespan, they physically shrink, slow down, and starve faster until they die of old age.',
      },
      {
        icon: RefreshCw, color: 'var(--color-tertiary)', title: 'Immigration',
        body: 'If an entire species goes extinct, don\'t panic! Migrants may eventually wander in from the edges of the map to re-seed the population.',
      },
      {
        icon: Heart, color: 'var(--color-primary)', title: 'Parental Care',
        body: 'New parents hover around their baby for a while, keeping it safe while it finds its feet.',
      },
    ],
  },
  {
    id: 'SOCIAL', label: 'Social Life', icon: Users, title: 'Social Life',
    topics: [
      {
        icon: Heart, color: 'var(--color-primary)', title: 'Moods & Speech',
        body: 'Creatures speak: speech bubbles show what they are thinking, and the inspector shows their mood - including joy, love and grief.',
      },
      {
        icon: Users, color: 'var(--color-secondary)', title: 'Courtship & Pair Bonds',
        body: 'Well-fed adults dance around each other before mating. A successful pair stays bonded and prefers each other for the next brood.',
      },
      {
        icon: Heart, color: 'var(--color-tertiary)', title: 'Family & Grief',
        body: 'Babies inherit blended stats from both parents, and close kin are never chosen as mates. When a bonded partner dies, the survivor visibly mourns.',
      },
    ],
  },
  {
    id: 'COLLECTION', label: 'Collection', icon: Book, title: 'The Darwinpedia',
    topics: [
      {
        icon: Star, color: 'var(--color-secondary)', title: 'Saving Life',
        body: 'Whenever you see a creature doing amazing things, click on them to open the Inspector. Hitting "Save" records their lifetime stats (like kills and food eaten) and generates a unique lore backstory for them!',
      },
      {
        icon: Download, color: 'var(--color-primary)', title: 'Trading Cards & Spawning',
        body: 'Open the Darwinpedia (the book icon in the top left) to view all your saved creatures as holographic trading cards. You can hit \'Spawn\' to drop them right back into the world, complete with a confetti celebration!',
      },
      {
        icon: Trophy, color: 'var(--color-tertiary)', title: 'Collection Sets',
        body: 'The Darwinpedia tracks completion sets for diets, movement types, sizes and all 27 species combinations. Finish a set to earn its badge.',
      },
    ],
  },
  {
    id: 'RESEARCH', label: 'Research', icon: Target, title: 'Active Research',
    topics: [
      {
        icon: Eye, color: 'var(--color-secondary)', title: 'Tracking Targets',
        body: 'You don\'t have to follow creatures with your camera all day! Click the Target icon in their inspector to pin their vitals to your Active Research HUD on the top right. You can track up to 3 creatures at the same time - Field Notebook research adds a fourth slot.',
      },
      {
        icon: X, color: 'var(--color-danger)', title: 'Ghost Eviction',
        body: 'If a tracked creature dies (or gets smited by you!), their tracker will automatically clear out so you can find a new favourite to watch.',
      },
    ],
  },
  {
    id: 'PROGRESS', label: 'Milestones', icon: Trophy, title: 'Milestones & Rewards',
    topics: [
      {
        icon: Globe2, color: 'var(--color-secondary)', title: 'Biodiversity Grade',
        body: 'The S-D grade in your HUD measures how varied your ecosystem is. Mix diets, movement types and sizes to raise it - the Diversity graph in the analytics shows the trend.',
      },
      {
        icon: Trophy, color: 'var(--color-tertiary)', title: 'Milestones & Trophy Shelf',
        body: 'Big moments - first kill, an apex creature, a balanced world, surviving a drought - unlock milestones, displayed on the Trophy Shelf in the Darwinpedia.',
      },
      {
        icon: Sparkles, color: 'var(--color-primary)', title: 'Research Points',
        body: 'Milestones and expedition wins earn RP. Spend them in the drawing lab on new colours, or in the Research tree (pause menu) on tools, decals, habitats and starting bonuses - your balance is shown on the shelf, the palette and the tree.',
      },
    ],
  },
  {
    id: 'EXPEDITIONS', label: 'Expeditions', icon: Compass, title: 'Expeditions',
    topics: [
      {
        icon: Compass, color: 'var(--color-primary)', title: 'Challenge Runs',
        body: 'Self-contained challenges with their own rules, score and best record: survive a drought, raise an apex hunter, hold a balanced ecosystem. Your save slots are untouched.',
      },
      {
        icon: Sun, color: 'var(--color-tertiary)', title: 'Daily Terrarium',
        body: 'One seeded expedition per day - the same world, spawns and creatures for everyone. Chase your best score.',
      },
      {
        icon: Download, color: 'var(--color-secondary)', title: 'Adopting a World',
        body: 'A running expedition can be saved into one of your three slots from the pause menu, then reloaded later as a normal sandbox.',
      },
    ],
  },
  {
    id: 'JOURNAL', label: 'Journal & Lineage', icon: BookOpen, title: 'Journal & Lineage',
    topics: [
      {
        icon: BookOpen, color: 'var(--color-blue)', title: 'Field Journal',
        body: 'The pause menu keeps a journal of kills, extinctions, migrations, weather, world events, milestones and your own god-tool actions. Filter it, or tap an entry to jump to the creature if it is still alive.',
      },
      {
        icon: Route, color: 'var(--color-secondary)', title: 'Family Trees',
        body: 'Selecting a creature shows its ancestors and how many living descendants it has. Lineages survive in your save file.',
      },
      {
        icon: Download, color: 'var(--color-primary)', title: 'Postcards & Backups',
        body: 'Turn the ecosystem into a shareable postcard, export or import any save as a file, and watch the autosave indicator - it tells you when progress is actually saved.',
      },
    ],
  },
  {
    id: 'CONTROLS', label: 'Controls', icon: MousePointer2, title: 'Controls & Shortcuts',
    topics: [
      {
        icon: MousePointer2, color: 'var(--color-primary)', title: 'Keyboard',
        body: '1-9 switch god tools (Bloom appears once researched), Space pauses or resumes, H opens this guide, and WASD or the arrow keys pan the camera. Esc closes any open menu.',
      },
      {
        icon: Hand, color: 'var(--color-secondary)', title: 'Mouse & Touch',
        body: 'Drag to pan, scroll or pinch to zoom, and click a creature to open its inspector. On phones and tablets, pinch with two fingers and drag with one.',
      },
      {
        icon: Eye, color: 'var(--color-tertiary)', title: 'Menus & Focus',
        body: 'Every menu traps keyboard focus while open and returns it when closed. While a dialog is open, the world behind it ignores your clicks.',
      },
    ],
  },
]

export function TutorialModal() {
  const isTutorialOpen = useUIStore((s) => s.isTutorialOpen)
  const closeTutorial = useUIStore((s) => s.closeTutorial)

  const [activeTab, setActiveTab] = useState<Tab>('QUICKSTART')
  const [activeChapter, setActiveChapter] = useState<ChapterId>('DRAWING')
  const containerRef = useRef<HTMLDivElement>(null)
  useFocusTrap(containerRef, isTutorialOpen)
  useEscapeKey(isTutorialOpen, closeTutorial)

  if (!isTutorialOpen) return null

  // Prevent clicks on the backdrop from falling through to the canvas
  const handleBackdropClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    closeTutorial()
  }

  const handleModalClick = (e: React.MouseEvent) => {
    e.stopPropagation()
  }

  const chapter = CHAPTERS.find((c) => c.id === activeChapter) ?? CHAPTERS[0]
  const ChapterIcon = chapter.icon

  return (
    <div className="tutorial-backdrop" onPointerDown={handleBackdropClick} onPointerUp={(e) => e.stopPropagation()}>
      <div className="tutorial-modal" ref={containerRef} role="dialog" aria-modal="true" aria-label="Help and controls" onPointerDown={handleModalClick} onPointerUp={handleModalClick}>

        <div className="tutorial-header">
          <div className="tutorial-tabs" role="tablist" aria-label="Help sections">
            <button
              role="tab"
              aria-selected={activeTab === 'QUICKSTART'}
              className={`tutorial-tab ${activeTab === 'QUICKSTART' ? 'active' : ''}`}
              onClick={() => setActiveTab('QUICKSTART')}
            >
              Quick Start
            </button>
            <button
              role="tab"
              aria-selected={activeTab === 'GUIDE'}
              className={`tutorial-tab ${activeTab === 'GUIDE' ? 'active' : ''}`}
              onClick={() => setActiveTab('GUIDE')}
            >
              Field Guide
            </button>
          </div>
          <button className="tutorial-close" onClick={closeTutorial} aria-label="Close Tutorial">
            <X size={24} />
          </button>
        </div>

        <div className="tutorial-content">
          {activeTab === 'QUICKSTART' ? (
            <div className="quickstart-view">
              <div className="quickstart-step">
                <div className="quickstart-icon"><Brush size={32} /></div>
                <div className="quickstart-text">
                  <h3>1. Make a Creature</h3>
                  <p>Click the big + button to draw your first creature! Big ones are tough tanks, while small ones are super speedy. Hover over the buttons to see what they do!</p>
                </div>
              </div>
              <div className="quickstart-step">
                <div className="quickstart-icon" style={{ background: 'var(--color-secondary)' }}><Eye size={32} /></div>
                <div className="quickstart-text">
                  <h3>2. Watch Them Grow</h3>
                  <p>Watch your creatures eat, fight, and survive! If they do well, they'll level up. Reach Level 5 to become a massive, glowing Boss!</p>
                </div>
              </div>
              <div className="quickstart-step">
                <div className="quickstart-icon" style={{ background: 'var(--color-primary)' }}><Zap size={32} /></div>
                <div className="quickstart-text">
                  <h3>3. Play God</h3>
                  <p>Use the tools at the bottom to mess with the world! Zap creatures with lightning, feed your favorites, or pick them up and drop them. Oh, and the game auto-saves every 40 seconds!</p>
                </div>
              </div>
              <div className="quickstart-step">
                <div className="quickstart-icon" style={{ background: 'var(--color-tertiary)' }}><Book size={32} /></div>
                <div className="quickstart-text">
                  <h3>4. Build your Collection</h3>
                  <p>Click on any creature you love to open the Inspector, then save them to the Darwinpedia! You'll get a holographic trading card with a unique backstory based on their life, and you can spawn them into any world!</p>
                </div>
              </div>
              <div className="quickstart-step">
                <div className="quickstart-icon" style={{ background: 'var(--color-danger)' }}><Target size={32} /></div>
                <div className="quickstart-text">
                  <h3>5. Track Favorites</h3>
                  <p>See a creature you love? Click the crosshair target icon to pin their health bar to the top-right of your screen! You can track up to 3 creatures at once.</p>
                </div>
              </div>
              <div className="quickstart-step">
                <div className="quickstart-icon" style={{ background: 'var(--color-blue)' }}><BookOpen size={32} /></div>
                <div className="quickstart-text">
                  <h3>6. Follow the Story</h3>
                  <p>The pause menu keeps a Field Journal of everything that happens, milestones pop up as you play, and Expeditions offer goal-driven runs when you want a challenge.</p>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="guide-nav">
                {CHAPTERS.map((ch) => {
                  const NavIcon = ch.icon
                  return (
                    <button
                      key={ch.id}
                      className={`guide-nav-item ${activeChapter === ch.id ? 'active' : ''}`}
                      onClick={() => setActiveChapter(ch.id)}
                    >
                      <NavIcon size={20} /> {ch.label}
                    </button>
                  )
                })}
              </div>
              <div className="guide-body">
                <div className="guide-chapter-header">
                  <ChapterIcon className="guide-chapter-icon" size={40} />
                  <h2 className="guide-chapter-title">{chapter.title}</h2>
                </div>
                {chapter.topics.map((topic) => {
                  const TopicIcon = topic.icon
                  return (
                    <div className="guide-topic" key={topic.title}>
                      <TopicIcon
                        className="guide-topic-icon"
                        size={24}
                        style={topic.color ? { color: topic.color } : undefined}
                      />
                      <div className="guide-topic-content">
                        <h4>{topic.title}</h4>
                        <p>{topic.body}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
