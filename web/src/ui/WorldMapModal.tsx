import { useEffect, useRef } from 'react'
import { Map as MapIcon, X } from 'lucide-react'
import { worldRef } from '../engine/worldRef'
import { CAMERA_TILT } from '../constants'
import { mapToWorldPoint, mapTransform } from '../utils/worldMap'
import { drawWorldMap } from '../utils/worldMapDraw'
import { dietColor } from '../utils/palette'
import { useUIStore } from '../store/useUIStore'
import { useSettingsStore } from '../store/useSettingsStore'
import { useEscapeKey } from '../hooks/useEscapeKey'
import { useFocusTrap } from '../hooks/useFocusTrap'
import './WorldMapModal.css'

/**
 * WorldMapModal - the whole country at a glance, and a way to travel it.
 *
 * A growing world needs a spatial overview more than another HUD widget: this
 * shows terrain, life and the camera rectangle, and a click moves the camera
 * (the deterministic simulation keeps running underneath).
 */
export function WorldMapModal() {
  const isOpen = useUIStore((s) => s.isWorldMapOpen)
  const close = useUIStore((s) => s.closeWorldMap)
  const colorBlindSafe = useSettingsStore((s) => s.colorBlindSafe)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  useFocusTrap(containerRef, isOpen)
  useEscapeKey(isOpen, close)

  useEffect(() => {
    if (!isOpen) return
    const draw = () => {
      const canvas = canvasRef.current
      const ctx = canvas?.getContext('2d')
      if (!canvas || !ctx) return
      drawWorldMap(
        ctx, worldRef.current, canvas.width, canvas.height,
        window.innerWidth, window.innerHeight, colorBlindSafe,
      )
    }
    draw()
    // 1 Hz: the map is for orientation, not animation.
    const interval = setInterval(draw, 1000)
    return () => clearInterval(interval)
  }, [isOpen, colorBlindSafe])

  if (!isOpen) return null

  const travel = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget
    const rect = canvas.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    const px = (event.clientX - rect.left) * (canvas.width / rect.width)
    const py = (event.clientY - rect.top) * (canvas.height / rect.height)
    const transform = mapTransform(
      worldRef.current.worldWidth, worldRef.current.worldHeight * CAMERA_TILT,
      canvas.width, canvas.height,
    )
    const point = mapToWorldPoint(transform, px, py)
    worldRef.current.camera.x = point.x
    worldRef.current.camera.y = point.y
    useUIStore.getState().setCameraMode('FREE')
    useUIStore.getState().setSelectedCreatureId(null)
  }

  return (
    <div className="world-map-overlay" onClick={close}>
      <div
        className="world-map-modal"
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-label="World map"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="world-map-header">
          <h2><MapIcon size={20} /> World Map</h2>
          <button className="world-map-close" onClick={close} aria-label="Close World Map">
            <X size={20} />
          </button>
        </div>

        <canvas
          ref={canvasRef}
          width={720}
          height={420}
          className="world-map-canvas"
          onClick={travel}
          aria-label="Terrain, creatures and camera position. Click to move the camera."
        />

        <div className="world-map-legend">
          <span className="legend-item"><span className="legend-dot" style={{ background: dietColor('HERBIVORE', colorBlindSafe) }} /> Herbivore</span>
          <span className="legend-item"><span className="legend-dot" style={{ background: dietColor('OMNIVORE', colorBlindSafe) }} /> Omnivore</span>
          <span className="legend-item"><span className="legend-dot" style={{ background: dietColor('CARNIVORE', colorBlindSafe) }} /> Carnivore</span>
          <span className="legend-item"><span className="legend-frame" /> Camera</span>
          {(worldRef.current.clans ?? [])
            .filter((clan) => clan.extinctAt === undefined)
            .slice(0, 6)
            .map((clan) => (
              <span key={clan.id} className="legend-item">
                <span className="legend-dot" style={{ background: clan.color }} /> {clan.name}
              </span>
            ))}
        </div>
        <p className="world-map-hint">Click anywhere on the map to move the camera there.</p>
      </div>
    </div>
  )
}
