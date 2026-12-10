import { useCallback, useEffect, useRef, useState } from 'react'
import { setupCanvas, getCanvasPoint } from '../renderer/canvasUtils'
import type { Decal } from '../types'
import { useCanvasHistory } from './useCanvasHistory'
import {
  applyBrushSettings, checkIsEmpty, clampDecalCenter, floodFill,
  getPixelBounds, hexToRgb, hitTestDecal, mirrorXPositions,
} from '../utils/drawingUtils'

const CANVAS_SIZE = 1024
/** Distance a pointer must travel before a decal tap becomes a drag. */
const DRAG_START_THRESHOLD = 2
/** Extra hit area around a decal - fingers are bigger than a 32px eye. */
const DECAL_HIT_PADDING = 10

type DrawingTool = 'BRUSH' | 'FILL' | 'ERASER' | 'STAMP'

export interface Stamp {
  type: 'EYE' | 'MOUTH'
  style: string
}

interface DecalDrag {
  index: number
  offsetX: number
  offsetY: number
  startX: number
  startY: number
  moved: boolean
  snapshotSaved: boolean
  /** Decals as they were before the drag - undo must restore this exact list. */
  baseDecals: Decal[]
}

export interface DrawingCanvasHandle {
  canvasRef:     React.RefObject<HTMLCanvasElement | null>
  isEmpty:       boolean
  activeTool:    DrawingTool
  setActiveTool: (tool: DrawingTool) => void
  activeStamp:   Stamp | null
  setActiveStamp: (stamp: Stamp | null) => void
  symmetry:      boolean
  setSymmetry:   (on: boolean) => void
  selectedDecal: number | null
  deleteSelectedDecal: () => void
  moveSelectedDecal: (direction: -1 | 1) => void
  exportBase64:  () => { image: string; adjustedDecals: Decal[] }
  clear:         () => void
  undo:          () => void
  canUndo:       boolean
  onPointerDown: (e: React.PointerEvent<HTMLElement>) => void
  onPointerMove: (e: React.PointerEvent<HTMLElement>) => void
  onPointerUp:   (e?: React.PointerEvent<HTMLElement>) => void
  decals:        Decal[]
}

/**
 * useDrawingCanvas — manages all drawing state for the creation canvas.
 *
 * Decals (eyes and mouths) are a separate non-destructive layer on top of the
 * pixel canvas: they can be grabbed and dragged, deleted individually, and are
 * captured by the same undo snapshots as the pixels.
 */
export function useDrawingCanvas(
  brushSize: number,
  brushColor: string,
): DrawingCanvasHandle {
  const canvasRef    = useRef<HTMLCanvasElement>(null)
  const ctxRef       = useRef<CanvasRenderingContext2D | null>(null)
  const isDrawing    = useRef(false)
  const isDirtyRef   = useRef(false) // tracks if pixels changed this stroke — avoids mid-stroke setState
  const activePointerIdRef = useRef<number | null>(null) // palm rejection: one stroke at a time
  const lastPointRef = useRef<{ x: number; y: number } | null>(null)
  const dragRef      = useRef<DecalDrag | null>(null)

  const { saveSnapshot, undo: doUndo, canUndo, clearHistory } = useCanvasHistory()

  const [isEmpty,       setIsEmpty]       = useState(true)
  const [activeTool,    setActiveTool]    = useState<DrawingTool>('BRUSH')
  const [activeStamp,   setActiveStamp]   = useState<Stamp | null>(null)
  const [decals,        setDecals]        = useState<Decal[]>([])
  const [symmetry,      setSymmetry]      = useState(false)
  const [selectedDecal, setSelectedDecal] = useState<number | null>(null)

  // ─── Mount: setup transparent canvas ─────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    // CRITICAL: Force DPR to 1 to prevent 36MB RAM explosion on mobile Retina screens
    const ctx = setupCanvas(canvas, CANVAS_SIZE, CANVAS_SIZE, 1)
    ctxRef.current = ctx
    // setupCanvas injects inline pixel values (style.width="1024px", style.height="1024px")
    // that fight against our CSS layout. We must clear them so CSS width/height: 100% takes
    // back control of the canvas's visual size.  The *buffer* size (canvas.width=1024) is
    // kept as-is — only the CSS presentation layer is cleared here.
    canvas.style.width  = ''
    canvas.style.height = ''
    applyBrushSettings(ctx, brushSize, brushColor)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ─── Update brush settings when props change ──────────────────────────────
  useEffect(() => {
    const ctx = ctxRef.current
    if (!ctx) return
    applyBrushSettings(ctx, brushSize, brushColor)
  }, [brushSize, brushColor])

  // ─── Stroke primitive (brush or eraser, mirrored when symmetry is on) ────
  const startStroke = useCallback((
    ctx: CanvasRenderingContext2D,
    pt: { x: number; y: number },
    e: React.PointerEvent<HTMLElement>,
    erasing: boolean,
  ) => {
    isDrawing.current = true

    const pressure = e.pointerType === 'pen' ? e.pressure : 1
    const normalizedPressure = pressure === 0 ? 0.5 : Math.max(0.1, pressure)
    const currentSize = erasing ? brushSize * 2 : brushSize * (0.2 + normalizedPressure * 1.5)

    if (erasing) {
      ctx.globalCompositeOperation = 'destination-out'
      ctx.strokeStyle = 'rgba(0,0,0,1)'
      ctx.fillStyle   = 'rgba(0,0,0,1)'
      ctx.lineWidth   = currentSize
    } else {
      ctx.globalCompositeOperation = 'source-over'
      applyBrushSettings(ctx, brushSize, brushColor)
      ctx.lineWidth = currentSize
    }

    ctx.beginPath()
    ctx.arc(pt.x, pt.y, ctx.lineWidth / 2, 0, Math.PI * 2)
    ctx.fill()
    if (symmetry) {
      ctx.beginPath()
      ctx.arc(CANVAS_SIZE - pt.x, pt.y, ctx.lineWidth / 2, 0, Math.PI * 2)
      ctx.fill()
    }

    ctx.beginPath()
    ctx.moveTo(pt.x, pt.y)
    lastPointRef.current = pt

    if (!erasing) isDirtyRef.current = true
  }, [brushSize, brushColor, symmetry])

  // ─── Pointer: DOWN ────────────────────────────────────────────────────────
  const onPointerDown = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const canvas = canvasRef.current
    const ctx    = ctxRef.current
    if (!canvas || !ctx) return

    // Palm rejection: while a stroke is active, ignore additional contacts.
    if (activePointerIdRef.current !== null) return
    activePointerIdRef.current = e.pointerId

    canvas.setPointerCapture(e.pointerId)

    // Force customDpr=1 to match setupCanvas
    const pt = getCanvasPoint(canvas, e.nativeEvent, 1)

    const hit = hitTestDecal(decals, pt.x, pt.y, e.pointerType === 'touch' ? 32 : DECAL_HIT_PADDING)

    // ── Eraser: the decal layer is editable too ──
    // A kid scrubbing over a stamped eye expects it to disappear. One snapshot
    // covers both the decal removal and the pixel erasing of this stroke.
    if (activeTool === 'ERASER') {
      saveSnapshot(canvas, decals)
      if (hit !== -1) {
        setDecals(prev => prev.filter((_, i) => i !== hit))
        setSelectedDecal(null)
      }
      startStroke(ctx, pt, e, true)
      return
    }

    // ── Grab an existing decal: drag to move, tap to select ──
    if (hit !== -1 && activeTool !== 'FILL') {
      dragRef.current = {
        index: hit,
        offsetX: pt.x - decals[hit].x,
        offsetY: pt.y - decals[hit].y,
        startX: pt.x,
        startY: pt.y,
        moved: false,
        snapshotSaved: false,
        baseDecals: decals,
      }
      setSelectedDecal(hit)
      return
    }

    setSelectedDecal(null)
    dragRef.current = null

    // ── Stamp: place the active eye/mouth (mirrored when symmetry is on) ──
    if (activeTool === 'STAMP' && activeStamp) {
      saveSnapshot(canvas, decals)
      // Stamps need to be much larger than a standard brush stroke to be visible on a 1024x1024 canvas.
      const size = Math.max(120, brushSize * 6)
      const xs = (symmetry ? mirrorXPositions(pt.x, CANVAS_SIZE) : [pt.x])
        .map((x) => clampDecalCenter(x, size, CANVAS_SIZE))
      const newDecals: Decal[] = xs.map((x) => ({
        type: activeStamp.type,
        style: activeStamp.style,
        x,
        y: pt.y,
        scale: size,
        rotation: 0,
      }))
      setSelectedDecal(decals.length)
      setDecals(prev => [...prev, ...newDecals])
      setIsEmpty(false)
      return
    }

    saveSnapshot(canvas, decals)

    if (activeTool === 'FILL') {
      // ── Fill bucket: flood fill at tap point (and its mirror) ──
      const physX     = Math.round(pt.x)
      const physY     = Math.round(pt.y)
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const [fr, fg, fb] = hexToRgb(brushColor)
      floodFill(imageData.data, physX, physY, fr, fg, fb, canvas.width, canvas.height)
      if (symmetry) {
        // Pixel index of the mirror: width - 1 - x. Running it on the already
        // filled buffer is safe - floodFill no-ops if the point is now the
        // fill colour, and fills the mirrored region otherwise.
        floodFill(imageData.data, canvas.width - 1 - physX, physY, fr, fg, fb, canvas.width, canvas.height)
      }
      ctx.putImageData(imageData, 0, 0)
      setIsEmpty(false)
      return
    }

    // ── Brush: start stroke ──
    startStroke(ctx, pt, e, false)
  }, [activeTool, activeStamp, brushSize, brushColor, decals, saveSnapshot, startStroke, symmetry])

  // ─── Pointer: MOVE ────────────────────────────────────────────────────────
  const onPointerMove = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const canvas = canvasRef.current
    const ctx    = ctxRef.current
    if (!canvas || !ctx) return

    const drag = dragRef.current
    if (!drag && !isDrawing.current) return

    const pt = getCanvasPoint(canvas, e.nativeEvent, 1)

    if (drag) {
      if (activePointerIdRef.current !== e.pointerId) return
      if (!drag.moved) {
        const dx = pt.x - drag.startX
        const dy = pt.y - drag.startY
        if (dx * dx + dy * dy < DRAG_START_THRESHOLD * DRAG_START_THRESHOLD) return
        drag.moved = true
      }
      // Snapshot lazily: a tap that selects without moving must not add a no-op undo step.
      if (!drag.snapshotSaved) {
        saveSnapshot(canvas, drag.baseDecals)
        drag.snapshotSaved = true
      }
      setDecals(prev => prev.map((d, i) => i === drag.index ? {
        ...d,
        x: clampDecalCenter(pt.x - drag.offsetX, d.scale, CANVAS_SIZE),
        y: clampDecalCenter(pt.y - drag.offsetY, d.scale, CANVAS_SIZE),
      } : d))
      return
    }

    if (!isDrawing.current) return

    const pressure = e.pointerType === 'pen' ? e.pressure : 1
    const normalizedPressure = pressure === 0 ? 0.5 : Math.max(0.1, pressure)
    ctx.lineWidth = activeTool === 'ERASER' ? brushSize * 2 : brushSize * (0.2 + normalizedPressure * 1.5)

    const last = lastPointRef.current

    ctx.lineTo(pt.x, pt.y)
    ctx.stroke()

    // Mirror the same segment across the vertical axis.
    if (symmetry && last) {
      ctx.beginPath()
      ctx.moveTo(CANVAS_SIZE - last.x, last.y)
      ctx.lineTo(CANVAS_SIZE - pt.x, pt.y)
      ctx.stroke()
    }

    ctx.beginPath()
    ctx.moveTo(pt.x, pt.y)
    lastPointRef.current = pt

    if (activeTool !== 'ERASER') {
      isDirtyRef.current = true // mark dirty — state update deferred to pointerUp
    }
  }, [activeTool, brushSize, symmetry, saveSnapshot])

  // ─── Pointer: UP ─────────────────────────────────────────────────────────
  const onPointerUp = useCallback((e?: React.PointerEvent<HTMLElement>) => {
    // A lifted palm/second finger must not end the active stroke.
    if (e && activePointerIdRef.current !== e.pointerId) return
    activePointerIdRef.current = null
    dragRef.current = null
    lastPointRef.current = null

    const ctx = ctxRef.current
    if (ctx) ctx.globalCompositeOperation = 'source-over'
    isDrawing.current = false

    // Flush the dirty flag — single setState here instead of on every move event
    if (isDirtyRef.current) {
      setIsEmpty(false)
      isDirtyRef.current = false
    }

    if (activeTool === 'ERASER') {
      const canvas = canvasRef.current
      if (canvas && ctx) {
        const empty = checkIsEmpty(ctx, canvas)
        setIsEmpty(empty)
      }
    }
  }, [activeTool])

  // ─── Delete the selected decal (button or Delete key) ────────────────────
  const deleteSelectedDecal = useCallback(() => {
    const canvas = canvasRef.current
    if (selectedDecal === null || !canvas) return
    saveSnapshot(canvas, decals)
    const remaining = decals.filter((_, i) => i !== selectedDecal)
    setDecals(remaining)
    setSelectedDecal(null)
    if (remaining.length === 0) {
      const ctx = ctxRef.current
      setIsEmpty(ctx ? checkIsEmpty(ctx, canvas) : true)
    }
  }, [selectedDecal, decals, saveSnapshot])

  /**
   * Reorder the selected decal in the stack. Array order is z-order (later
   * decals draw on top), so +1 brings it forward and -1 sends it back.
   */
  const moveSelectedDecal = useCallback((direction: -1 | 1) => {
    const canvas = canvasRef.current
    if (selectedDecal === null || !canvas) return
    const target = selectedDecal + direction
    if (target < 0 || target >= decals.length) return
    saveSnapshot(canvas, decals)
    setDecals(prev => {
      const next = [...prev]
      const [moved] = next.splice(selectedDecal, 1)
      next.splice(target, 0, moved)
      return next
    })
    setSelectedDecal(target)
  }, [selectedDecal, decals, saveSnapshot])

  useEffect(() => {
    if (selectedDecal === null) return
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const tag = target?.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || target?.isContentEditable) return
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        deleteSelectedDecal()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedDecal, deleteSelectedDecal])

  // ─── Controls ─────────────────────────────────────────────────────────────
  const clear = useCallback(() => {
    const canvas = canvasRef.current
    const ctx    = ctxRef.current
    if (!canvas || !ctx) return
    ctx.globalCompositeOperation = 'source-over'
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    applyBrushSettings(ctx, brushSize, brushColor)
    setIsEmpty(true)
    clearHistory()
    setDecals([])
    setSelectedDecal(null)
    dragRef.current = null
  }, [brushSize, brushColor, clearHistory])

  const undo = useCallback(async () => {
    const canvas = canvasRef.current
    const ctx    = ctxRef.current
    if (!canvas || !ctx) return

    setSelectedDecal(null)
    dragRef.current = null

    try {
      const snapshot = await doUndo(canvas, ctx, setDecals)
      if (snapshot) {
        const empty = checkIsEmpty(ctx, canvas)
        // If there are decals, it's technically not empty
        setIsEmpty(empty && snapshot.decals.length === 0)
      }
    } catch (err) {
      console.error('Undo failed', err)
    }
  }, [doUndo])

  // ─── Zero-Cost Auto-Crop Export ──────────────────────────────────────────────
  const exportBase64 = useCallback((): { image: string; adjustedDecals: Decal[] } => {
    const canvas = canvasRef.current
    const ctx = ctxRef.current
    if (!canvas || !ctx) return { image: '', adjustedDecals: [] }

    // Calculate exact pixel bounding box
    const bounds = getPixelBounds(ctx, canvas.width, canvas.height, decals)

    // If perfectly empty or bounds are invalid, return empty
    const { minX, minY, maxX, maxY } = bounds
    if (minX >= maxX || minY >= maxY) return { image: canvas.toDataURL('image/png'), adjustedDecals: decals }

    // Add slight padding to the bounds
    const padding = 10
    const cropX = Math.max(0, Math.floor(minX - padding))
    const cropY = Math.max(0, Math.floor(minY - padding))
    const cropW = Math.min(CANVAS_SIZE - cropX, Math.ceil(maxX - minX + padding * 2))
    const cropH = Math.min(CANVAS_SIZE - cropY, Math.ceil(maxY - minY + padding * 2))

    const maxDim = Math.max(cropW, cropH)

    // Create an offscreen canvas specifically sized to a perfect square
    const offscreen = document.createElement('canvas')
    offscreen.width = maxDim
    offscreen.height = maxDim
    const octx = offscreen.getContext('2d')
    if (!octx) return { image: '', adjustedDecals: [] }

    // BOTTOM-CENTER ALIGNMENT:
    // X is centered. Y is pushed to the bottom so wobble/squash pivots correctly at the feet.
    const offsetX = Math.floor((maxDim - cropW) / 2)
    const offsetY = maxDim - cropH

    // Draw only the cropped portion from the main canvas
    octx.drawImage(canvas, cropX, cropY, cropW, cropH, offsetX, offsetY, cropW, cropH)

    // Shift decals by the crop offset
    const adjustedDecals = decals.map(d => ({
      ...d,
      x: d.x - cropX + offsetX,
      y: d.y - cropY + offsetY
    }))

    const result = { image: offscreen.toDataURL('image/png'), adjustedDecals }

    // Explicitly zero the buffer to release GPU memory on iOS/Safari
    offscreen.width = 0
    offscreen.height = 0

    return result
  }, [decals])

  return {
    canvasRef,
    isEmpty,
    activeTool,
    setActiveTool,
    activeStamp,
    setActiveStamp,
    symmetry,
    setSymmetry,
    selectedDecal,
    deleteSelectedDecal,
    moveSelectedDecal,
    exportBase64,
    clear,
    undo,
    canUndo,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    decals,
  }
}
