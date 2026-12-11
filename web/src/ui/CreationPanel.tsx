import { useState, useRef } from 'react'
import type { CreatureSize, MovementType, DietType } from '../types'
import { useDrawingCanvas } from '../hooks/useDrawingCanvas'
import { generateRandomName } from '../utils/nameGenerator'
import { analyzeInk } from '../utils/inkStats'
import { bakeCreatureSprites } from '../renderer/baker'
import { CreationTools } from './CreationTools'
import { CreationSettings } from './CreationSettings'
import { CreationCanvas } from './CreationCanvas'
import { WorldBuilderTab } from './WorldBuilder'
import { useUIStore } from '../store/useUIStore';
import { useEngineStore } from '../store/useEngineStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useEscapeKey } from '../hooks/useEscapeKey';

export function CreationPanel() {
  const isPanelOpen   = useUIStore((s) => s.isPanelOpen)
  const closePanel    = useUIStore((s) => s.closePanel)
  const queueCreature = useEngineStore((s) => s.queueCreature)
  const uiScale       = useSettingsStore((s) => s.uiScale)

  // Tab state
  const [activeTab, setActiveTab] = useState<'CREATURE' | 'WORLD'>('CREATURE')
  const containerRef = useRef<HTMLDivElement>(null)
  useFocusTrap(containerRef, isPanelOpen)
  // The drawing survives a close, so Escape is safe (it is not a discard).
  useEscapeKey(isPanelOpen, closePanel)

  // Settings state (creature canvas only)
  const [brushSize,  setBrushSize]  = useState(10)
  const [brushColor, setBrushColor] = useState('#4A3B32')

  // Trait state
  const [name,     setName]     = useState('')
  const [size,     setSize]     = useState<CreatureSize>('MEDIUM')
  const [movement, setMovement] = useState<MovementType>('CRAWLER')
  const [diet,     setDiet]     = useState<DietType>('HERBIVORE')

  // Drawing Canvas Hook (lifted to root of modal)
  const drawing = useDrawingCanvas(brushSize, brushColor)

  // Loading state for baking
  const [isBaking, setIsBaking] = useState(false)

  async function handleRelease() {
    if (drawing.isEmpty || isBaking) return
    setIsBaking(true)
    try {
      const { image: dataURL, adjustedDecals } = drawing.exportBase64()

      // The shape of the drawing becomes part of the creature's biology:
      // a fat blob spawns as a tank, a wide flat one as a sprinter.
      const canvas = drawing.canvasRef.current
      const ctx = canvas?.getContext('2d')
      const inkStats = canvas && ctx
        ? analyzeInk(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)
        : undefined
      
      // Auto-generate name if left blank
      const finalName = name.trim() || generateRandomName()
      
      // Pre-bake the SVG decals onto the 4 state frames
      const bakedSprites = await bakeCreatureSprites(dataURL, adjustedDecals)
      
      queueCreature({ 
        drawingData: dataURL, 
        size, 
        movement, 
        diet, 
        name: finalName,
        // Must be the CROPPED decals: bakedSprites were rendered against the
        // cropped body image, so the originals would be offset on re-use.
        decals: adjustedDecals,
        inkStats,
        bakedSprites 
      })
      
      drawing.clear()
      setName('') // reset name for next creature
      closePanel()
    } catch (err) {
      // Sprite baking can fail (e.g. a decode error). The drawing is kept so
      // the player can retry instead of losing the creature to a stuck button.
      console.error('Failed to bake creature sprites', err)
    } finally {
      setIsBaking(false)
    }
  }

  return (
    <div className={`creation-modal-overlay ${isPanelOpen ? 'open' : ''}`} aria-hidden={!isPanelOpen} inert={!isPanelOpen}>
      <div className="creation-modal-container" ref={containerRef} role="dialog" aria-modal="true" aria-label="Creation lab">
        
        {/* Left Column: Creature Tools — hidden in World tab (it has its own sidebar) */}
        {activeTab !== 'WORLD' && (
          <CreationTools 
            drawing={drawing} 
            activeTab={activeTab} 
            setActiveTab={setActiveTab} 
          />
        )}

        {activeTab === 'WORLD' ? (
          /* WorldBuilderTab owns its own brush/size state — not shared with creature canvas */
          <WorldBuilderTab 
            isVisible={isPanelOpen} 
            closePanel={closePanel}
            onSwitchToCreature={() => setActiveTab('CREATURE')}
          />
        ) : (
          <>
            {/* Center Column: Massive Canvas */}
            <CreationCanvas 
              name={name} 
              setName={setName} 
              drawing={drawing} 
              uiScale={uiScale} 
              brushSize={brushSize} 
              brushColor={brushColor} 
              closePanel={closePanel} 
            />

            {/* Right Column: Settings */}
            <CreationSettings 
              isOpen={isPanelOpen}
              brushColor={brushColor} 
              setBrushColor={setBrushColor} 
              brushSize={brushSize} 
              setBrushSize={setBrushSize} 
              size={size} 
              setSize={setSize} 
              movement={movement} 
              setMovement={setMovement} 
              diet={diet} 
              setDiet={setDiet} 
              handleRelease={handleRelease} 
              drawing={drawing} 
              isBaking={isBaking} 
            />
          </>
        )}

      </div>
    </div>
  )
}
