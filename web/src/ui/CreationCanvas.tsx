import { useState } from 'react'
import { Dices, X, PaintBucket, ArrowRight, Trash2, BringToFront, SendToBack } from 'lucide-react'
import { generateRandomName } from '../utils/nameGenerator'
import { getDecalDataUrl } from '../renderer/decals'
import { analyzeInk } from '../utils/inkStats'
import { InkRadar } from './InkRadar'
import type { InkAnalysis } from '../types'
import type { useDrawingCanvas } from '../hooks/useDrawingCanvas'

interface CreationCanvasProps {
  name: string
  setName: (name: string) => void
  drawing: ReturnType<typeof useDrawingCanvas>
  uiScale: number
  brushSize: number
  brushColor: string
  closePanel: () => void
}

export function CreationCanvas({
  name, setName,
  drawing,
  uiScale,
  brushSize, brushColor,
  closePanel
}: CreationCanvasProps) {
  const [showCursor, setShowCursor] = useState(false)
  const [cursorPos, setCursorPos] = useState({ x: -100, y: -100, scale: 1 })
  const [inkAnalysis, setInkAnalysis] = useState<InkAnalysis | null>(null)

  /** Ends a stroke, then refreshes the live stat preview from the pixels. */
  const handleStrokeEnd = (e: React.PointerEvent<HTMLElement>) => {
    drawing.onPointerUp(e)
    const canvas = drawing.canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (canvas && ctx) {
      setInkAnalysis(analyzeInk(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height))
    }
  }

  const selectedDecal = drawing.selectedDecal !== null
    ? drawing.decals[drawing.selectedDecal] ?? null
    : null

  return (
    <div className="col-canvas-area">

      <div className="canvas-header">
        <div className="canvas-header-input-row">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name your creature..."
            className="name-input"
            aria-label="Creature Name"
            style={{ textAlign: 'center', flex: 1 }}
          />
          <button
            className="icon-btn"
            onClick={() => setName(generateRandomName())}
            aria-label="Randomize Name"
            title="Randomize Name"
            style={{ flexShrink: 0 }}
          >
            <Dices size={24} />
          </button>
        </div>
        <div className="canvas-helper-text">
          Draw your creature facing right <ArrowRight size={16} aria-hidden="true" />
        </div>
      </div>

      <button
        className="btn-close"
        onClick={closePanel}
        aria-label="Close Creation Modal"
      >
        <X />
      </button>

      <div className="col-canvas canvas-inner-wrapper">
        {/*
          CRITICAL UI RULE (DO NOT REMOVE OR CHANGE):
          We MUST use `containerType: 'size'` on the parent and `100cqmin` on the child.
          This mathematically forces this div to be a PERFECT SQUARE equal to the smallest dimension of the screen.
          If this becomes a rectangle, `object-fit: contain` will letterbox the canvas, causing `getBoundingClientRect`
          to be completely disjointed from the visual pixels, causing massive pointer drift when drawing.
          DO NOT USE `aspect-ratio: 1/1` here, it will fail due to flexbox rules.
        */}
        <div
          className="canvas-square"
          style={{ position: 'relative', width: '100cqmin', height: '100cqmin' }}
          onPointerEnter={(e) => {
            if (e.pointerType === 'mouse') setShowCursor(true)
          }}
          onPointerLeave={() => {
            setShowCursor(false)
            drawing.onPointerUp()
          }}
          onPointerMove={(e) => {
            if (e.pointerType === 'mouse') {
              const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect()
              // rect.width is in SCREEN pixels (post CSS transform: scale).
              // The cursor dot uses CSS `transform: translate()` which lives INSIDE the
              // scaled container — 1 CSS px here = uiScale screen px.
              // We must divide by uiScale to convert screen coords to CSS coords.
              // (This is different from getCanvasPoint which maps directly to the
              // 1024-buffer and does not care about the CSS transform hierarchy.)
              const scale = (rect.width / uiScale) / 1024
              setCursorPos({
                x: (e.clientX - rect.left) / uiScale,
                y: (e.clientY - rect.top) / uiScale,
                scale
              })
              if (!showCursor) setShowCursor(true)
            } else {
              if (showCursor) setShowCursor(false)
            }
            drawing.onPointerMove(e)
          }}
          onPointerDown={drawing.onPointerDown}
          onPointerUp={handleStrokeEnd}
          onPointerCancel={handleStrokeEnd}
        >
          <canvas
            ref={drawing.canvasRef}
            className="drawing-canvas"
            style={{ cursor: 'none', display: 'block', width: '100%', height: '100%', touchAction: 'none' }}
            aria-label="Drawing space"
          />

          <InkRadar analysis={inkAnalysis} />

          {/* Symmetry guide: the invisible axis the strokes mirror across */}
          {drawing.symmetry && (
            <div className="symmetry-guide" aria-hidden="true" />
          )}

          {/* Render Decals on top of canvas */}
          {drawing.decals.map((decal, i) => (
            <img
              key={i}
              data-decal-index={i}
              src={getDecalDataUrl(decal.style, 'OPEN')}
              style={{
                position: 'absolute',
                top: `${(decal.y / 1024) * 100}%`,
                left: `${(decal.x / 1024) * 100}%`,
                width: `${(decal.scale / 1024) * 100}%`,
                height: `${(decal.scale / 1024) * 100}%`,
                transform: `translate(-50%, -50%) rotate(${decal.rotation}rad)`,
                pointerEvents: 'none',
                zIndex: 5
              }}
              alt=""
            />
          ))}

          {/* Selection: outline + edit bar, so a misplaced eye is one tap from fixed */}
          {selectedDecal && (
            <>
              <div
                className="decal-selection"
                aria-hidden="true"
                style={{
                  top: `${((selectedDecal.y - selectedDecal.scale / 2) / 1024) * 100}%`,
                  left: `${((selectedDecal.x - selectedDecal.scale / 2) / 1024) * 100}%`,
                  width: `${(selectedDecal.scale / 1024) * 100}%`,
                  height: `${(selectedDecal.scale / 1024) * 100}%`,
                }}
              />
              <div
                className="decal-edit-bar"
                style={{
                  top: `${Math.min(92, Math.max(8, ((selectedDecal.y - selectedDecal.scale / 2) / 1024) * 100))}%`,
                  left: `${Math.min(88, Math.max(12, (selectedDecal.x / 1024) * 100))}%`,
                }}
              >
                <button
                  className="decal-edit-btn"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => drawing.moveSelectedDecal(-1)}
                  disabled={drawing.selectedDecal === 0}
                  aria-label="Send part backward"
                  title="Send backward"
                >
                  <SendToBack size={16} />
                </button>
                <button
                  className="decal-edit-btn"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => drawing.moveSelectedDecal(1)}
                  disabled={drawing.selectedDecal === drawing.decals.length - 1}
                  aria-label="Bring part forward"
                  title="Bring forward"
                >
                  <BringToFront size={16} />
                </button>
                <button
                  className="decal-edit-btn decal-edit-delete"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={drawing.deleteSelectedDecal}
                  aria-label="Remove selected part"
                  title="Remove selected part"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </>
          )}

          {/* Custom Brush Cursor */}
          {showCursor && (() => {
            if (drawing.activeTool === 'FILL') {
              return (
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    pointerEvents: 'none',
                    transform: `translate(${cursorPos.x - 12}px, ${cursorPos.y - 12}px)`,
                    color: brushColor,
                    filter: 'drop-shadow(0px 2px 4px rgba(0,0,0,0.5))',
                    zIndex: 10
                  }}
                >
                  <PaintBucket size={24} />
                  <div style={{
                    position: 'absolute',
                    top: '20px',
                    left: '2px',
                    width: '4px',
                    height: '4px',
                    backgroundColor: 'white',
                    border: '1px solid black',
                    borderRadius: '50%'
                  }} />
                </div>
              );
            }

            // If stamping, cursor should reflect stamp size
            const currentBrushSize = drawing.activeTool === 'STAMP' ? Math.max(120, brushSize * 6) : brushSize;
            const cssSize = currentBrushSize * cursorPos.scale;

            // Ghost of the actual eye/mouth, so you see what you are placing.
            if (drawing.activeTool === 'STAMP' && drawing.activeStamp) {
              return (
                <img
                  className="stamp-ghost"
                  src={getDecalDataUrl(drawing.activeStamp.style, 'OPEN')}
                  alt=""
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    pointerEvents: 'none',
                    transform: `translate(${cursorPos.x - cssSize / 2}px, ${cursorPos.y - cssSize / 2}px)`,
                    width: cssSize,
                    height: cssSize,
                    opacity: 0.45,
                    zIndex: 10,
                  }}
                />
              );
            }

            return (
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  pointerEvents: 'none',
                  transform: `translate(${cursorPos.x - cssSize / 2}px, ${cursorPos.y - cssSize / 2}px)`,
                  width: cssSize,
                  height: cssSize,
                  borderRadius: '50%',
                  backgroundColor: drawing.activeTool === 'ERASER' ? 'white' : brushColor,
                  border: drawing.activeTool === 'ERASER' ? '3px solid #E2DDD5' : 'none',
                  boxShadow: drawing.activeTool !== 'ERASER' ? '0 0 0 1px white, 0 0 0 2px black' : 'none',
                  opacity: 0.8,
                  zIndex: 10
                }}
              />
            );
          })()}
        </div>
      </div>
    </div>
  )
}
