import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  Paintbrush, PaintBucket, Eraser, Undo2, Trash2, Eye, Smile, ChevronDown,
  Zap, Swords, Shield, Activity, Globe2, FlipHorizontal2, X, Dna,
} from 'lucide-react'
import { getDecalDataUrl } from '../renderer/decals'
import { DECAL_STATS } from '../constants'
import { useRewardsStore } from '../features/rewards/useRewardsStore'
import { RESEARCH_LOCKED_DECALS } from '../features/research/researchConfig'
import type { useDrawingCanvas, Stamp } from '../hooks/useDrawingCanvas'

interface CreationToolsProps {
  drawing: ReturnType<typeof useDrawingCanvas>
  activeTab: 'CREATURE' | 'WORLD'
  setActiveTab: (tab: 'CREATURE' | 'WORLD') => void
}

const EYE_STYLES = ['CARNIVORE_EYE', 'HERBIVORE_EYE', 'INSECT_EYE', 'NOCTURNAL_EYE', 'AQUATIC_EYE', 'THERMAL_EYE']
const MOUTH_STYLES = ['CARNIVORE_JAW', 'HERBIVORE_JAW', 'BEAK', 'PROBOSCIS', 'BALEEN', 'TUSK_JAW']

/** 'CARNIVORE_EYE' -> 'Carnivore Eye' */
function formatStyle(style: string) {
  return style.split('_').map((w) => w.charAt(0) + w.slice(1).toLowerCase()).join(' ')
}

function StatIcon({ label }: { label: string }) {
  if (label === 'Damage' || label === 'Base Damage') return <Swords size={14} />
  if (label === 'Sight') return <Eye size={14} />
  if (label === 'Speed') return <Zap size={14} />
  if (label === 'Energy') return <Activity size={14} />
  if (label === 'Bravery') return <Shield size={14} />
  return null
}

/**
 * Persistent details for the decal about to be placed.
 *
 * It used to be a hover tooltip, which touch users could never read: tapping a
 * flyout item armed the stamp and closed the flyout first. Always-on details
 * also surface the 1-DNA cost, which the budget badge alone never explained.
 */
function DecalDetails({ style }: { style: string }) {
  const info = DECAL_STATS[style]
  if (!info) return null
  return (
    <div className="decal-details" aria-live="polite">
      <div className="decal-details-head">
        <span className="decal-details-name">{formatStyle(style)}</span>
        <span className="decal-cost"><Dna size={14} /> 1 DNA</span>
      </div>
      <p className="decal-desc">{info.desc}</p>
      <div className="decal-stats">
        {info.stats.map((stat, i) => (
          <div key={i} className={`decal-stat-row ${stat.isGood ? 'stat-good' : 'stat-bad'}`}>
            <StatIcon label={stat.label} />
            <span>{stat.value} {stat.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function CreationTools({ drawing, activeTab, setActiveTab }: CreationToolsProps) {
  const [activeCategory, setActiveCategory] = useState<'EYE' | 'MOUTH' | null>(null)
  /** Style whose details are shown; on touch the first tap previews, the second places. */
  const [previewStyle, setPreviewStyle] = useState<string>(EYE_STYLES[0])
  // React click events do not carry pointerType, so remember it from pointerdown.
  const pointerTypeRef = useRef<string>('mouse')
  const unlocks = useRewardsStore((state) => state.unlocks)
  const isDecalUnlocked = (style: string) => {
    const required = RESEARCH_LOCKED_DECALS[style]
    return !required || unlocks.includes(required)
  }
  const eyeStyles = EYE_STYLES.filter(isDecalUnlocked)
  const mouthStyles = MOUTH_STYLES.filter(isDecalUnlocked)

  const toggleCategory = (category: 'EYE' | 'MOUTH') => {
    if (activeCategory === category) {
      setActiveCategory(null)
      return
    }
    setActiveCategory(category)
    setPreviewStyle(category === 'EYE' ? EYE_STYLES[0] : MOUTH_STYLES[0])
  }

  const chooseStyle = (type: Stamp['type'], style: string) => {
    // Touch has no hover: the first tap only reveals the details, so a kid can
    // see the stats before committing. The second tap places the part.
    if (pointerTypeRef.current === 'touch' && previewStyle !== style) {
      setPreviewStyle(style)
      return
    }
    drawing.setActiveTool('STAMP')
    drawing.setActiveStamp({ type, style })
    setActiveCategory(null)
  }

  const renderCategory = (type: Stamp['type'], title: string, icon: ReactNode, styles: string[]) => (
    <div className="feature-category-wrapper feature-category-wrapper--spaced">
      <button
        className={`tool-btn ${activeCategory === type ? 'active' : ''} ${drawing.activeStamp?.type === type ? 'has-stamp' : ''}`}
        onClick={() => toggleCategory(type)}
        aria-expanded={activeCategory === type}
      >
        {icon}
        <span className="tool-label">{title}</span>
        {drawing.activeStamp?.type === type && <span className="category-stamp-dot" aria-label="Part selected" />}
        <ChevronDown className={`category-chevron ${activeCategory === type ? 'open' : ''}`} size={18} />
      </button>

      {activeCategory === type && (
        <div className="feature-flyout">
          <div className="flyout-grid">
            {styles.map((style) => (
              <button
                key={style}
                className={`flyout-item ${drawing.activeTool === 'STAMP' && drawing.activeStamp?.style === style ? 'active' : ''} ${previewStyle === style ? 'previewed' : ''}`}
                onPointerDown={(e) => { pointerTypeRef.current = e.pointerType }}
                onFocus={() => setPreviewStyle(style)}
                onMouseEnter={() => setPreviewStyle(style)}
                onClick={() => chooseStyle(type, style)}
                aria-label={`${formatStyle(style)}: ${DECAL_STATS[style]?.desc ?? ''} Costs 1 DNA.`}
                aria-pressed={drawing.activeTool === 'STAMP' && drawing.activeStamp?.style === style}
              >
                <img src={getDecalDataUrl(style, 'OPEN')} width={32} height={32} alt="" />
                <span className="flyout-cost" aria-hidden="true">1</span>
              </button>
            ))}
          </div>
          <DecalDetails style={previewStyle} />
        </div>
      )}
    </div>
  )

  return (
    <div className="col-tools-panel">
      {/* Tab Navigation Pill */}
      <button
        className="tool-btn pill--primary"
        style={{
          padding: 'var(--space-md) var(--space-lg)',
          justifyContent: 'center',
          flexShrink: 0
        }}
        onClick={() => setActiveTab('WORLD')}
      >
        <Globe2 size={24} />
        <span className="tool-label" style={{ fontSize: '18px' }}>World Sandbox</span>
      </button>

      {/* Main Tools Card */}
      <div className="modal-card col-tools" style={{ overflowY: 'auto', flex: 1 }}>
        <div>
          <div className="section-title">Tools</div>

          <button
            className={`tool-btn ${drawing.activeTool === 'BRUSH' && activeTab === 'CREATURE' ? 'active' : ''}`}
            onClick={() => { drawing.setActiveTool('BRUSH'); setActiveTab('CREATURE'); }}
          >
            <Paintbrush />
            <span className="tool-label">Draw</span>
          </button>

          <button
            className={`tool-btn tool-btn--spaced ${drawing.activeTool === 'FILL' ? 'active' : ''}`}
            onClick={() => drawing.setActiveTool('FILL')}
          >
            <PaintBucket />
            <span className="tool-label">Fill</span>
          </button>

          <button
            className={`tool-btn tool-btn--spaced ${drawing.activeTool === 'ERASER' ? 'active' : ''}`}
            onClick={() => { drawing.setActiveTool('ERASER'); drawing.setActiveStamp(null) }}
          >
            <Eraser />
            <span className="tool-label">Erase</span>
          </button>

          <button
            className={`tool-btn tool-btn--spaced ${drawing.symmetry ? 'active' : ''}`}
            onClick={() => drawing.setSymmetry(!drawing.symmetry)}
            aria-pressed={drawing.symmetry}
            title="Mirror strokes and stamps across the middle"
          >
            <FlipHorizontal2 />
            <span className="tool-label">Mirror</span>
          </button>
        </div>

        <div>
          <div className="section-title">Features</div>

          {/* Status: which part is armed. Without it the stamp stayed active
              invisibly after the flyout closed and every tap placed another. */}
          {drawing.activeStamp && (
            <div className="active-stamp-chip">
              <img src={getDecalDataUrl(drawing.activeStamp.style, 'OPEN')} width={24} height={24} alt="" />
              <span>{formatStyle(drawing.activeStamp.style)}</span>
              <button
                className="active-stamp-cancel"
                aria-label="Cancel part stamp"
                onClick={() => { drawing.setActiveStamp(null); drawing.setActiveTool('BRUSH') }}
              >
                <X size={16} />
              </button>
            </div>
          )}

          {renderCategory('EYE', 'Eyes', <Eye />, eyeStyles)}
          {renderCategory('MOUTH', 'Mouths', <Smile />, mouthStyles)}
        </div>

        <div>
          <div className="section-title">Actions</div>
          <button
            className="tool-btn"
            onClick={drawing.undo}
            disabled={!drawing.canUndo}
            style={{ opacity: drawing.canUndo ? 1 : 0.5 }}
          >
            <Undo2 />
            <span className="tool-label">Undo</span>
          </button>
          <button
            className="tool-btn tool-btn--spaced"
            onClick={drawing.clear}
          >
            <Trash2 />
            <span className="tool-label">Clear</span>
          </button>
        </div>
      </div>
    </div>
  )
}
