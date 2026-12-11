import { useState } from 'react'
import { X, Dna, Undo2 } from 'lucide-react'
import { worldRef } from '../engine/worldRef'
import { useDrawingCanvas } from '../hooks/useDrawingCanvas'
import { bakeCreatureSprites } from '../renderer/baker'
import { releaseImage } from '../renderer/imageCache'
import { EVOLUTION_INK_BUDGET } from '../constants'
import { countInk, compositeEvolution, EVOLUTION_CANVAS_SIZE } from '../utils/evolutionUtils'
import './EvolutionModal.css'

interface Props {
  creatureId: string
  onClose: () => void
}

/**
 * The Evolution Lab: the creature's body is locked underneath a fresh drawing
 * layer. Spending the ink budget on upgrades re-bakes its sprites, and since
 * babies inherit `drawingData`, the new look spreads through the lineage.
 */
export function EvolutionModal({ creatureId, onClose }: Props) {
  const creature = worldRef.current.creatures.find((c) => c.id === creatureId)
  const drawing = useDrawingCanvas(8, '#4A3B32')
  const [ink, setInk] = useState(0)
  const [isSaving, setIsSaving] = useState(false)

  // The budget is measured when a stroke ends, not per pixel.
  const handlePointerUp = () => {
    drawing.onPointerUp()
    const canvas = drawing.canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (canvas && ctx) setInk(countInk(ctx, EVOLUTION_CANVAS_SIZE))
  }

  if (!creature) return null

  const overBudget = ink > EVOLUTION_INK_BUDGET
  const canSave = ink > 0 && !overBudget && !isSaving

  const handleSave = async () => {
    const canvas = drawing.canvasRef.current
    if (!canvas || !canSave) return
    if (!worldRef.current.creatures.some((c) => c.id === creature.id)) {
      onClose() // it died while the lab was open
      return
    }
    setIsSaving(true)
    try {
      const composite = await compositeEvolution(creature.drawingData, canvas)
      const bakedSprites = await bakeCreatureSprites(composite, creature.decals ?? [])
      releaseImage(creature.id) // the renderer reloads from the new drawingData
      creature.drawingData = composite
      creature.bakedSprites = bakedSprites
      creature.hasEvolved = true
      onClose()
    } catch (err) {
      console.error('Failed to evolve creature', err)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="evolution-backdrop">
      <div className="evolution-panel" role="dialog" aria-modal="true" aria-label="Evolution lab">
        <header className="evolution-header">
          <div>
            <h2 className="evolution-title">Evolution Lab</h2>
            <p className="evolution-subtitle">
              {creature.name} reached the apex - draw its upgrade.
            </p>
          </div>
          <button className="btn-close" onClick={onClose} aria-label="Close evolution lab">
            <X size={22} />
          </button>
        </header>

        <div className="evolution-canvas-square">
          <img className="evolution-base" src={creature.drawingData} alt="" draggable={false} />
          <canvas
            ref={drawing.canvasRef}
            className="evolution-layer"
            aria-label="Evolution drawing layer"
            onPointerDown={drawing.onPointerDown}
            onPointerMove={drawing.onPointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          />
        </div>

        <div className="evolution-meter" aria-hidden="true">
          <div
            className={`evolution-meter-fill ${overBudget ? 'over' : ''}`}
            style={{ width: `${Math.min(100, (ink / EVOLUTION_INK_BUDGET) * 100)}%` }}
          />
          <span className="evolution-meter-text">
            <Dna size={14} /> {ink} / {EVOLUTION_INK_BUDGET} DNA ink
          </span>
        </div>
        {overBudget && (
          <div className="evolution-warning" role="alert">
            Too much ink - undo or erase some strokes.
          </div>
        )}

        <div className="evolution-actions">
          <button className="evolution-btn" onClick={drawing.undo} disabled={!drawing.canUndo}>
            <Undo2 size={16} /> Undo
          </button>
          <button className="evolution-btn" onClick={onClose}>Cancel</button>
          <button className="evolution-btn primary" onClick={handleSave} disabled={!canSave}>
            {isSaving ? 'Evolving...' : 'Evolve'}
          </button>
        </div>
      </div>
    </div>
  )
}
