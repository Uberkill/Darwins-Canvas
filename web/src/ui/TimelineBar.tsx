import { useEffect, useRef, useState } from 'react'
import { RotateCcw, X } from 'lucide-react'
import { useUIStore } from '../store/useUIStore'
import { useEngineStore } from '../store/useEngineStore'
import { useEscapeKey } from '../hooks/useEscapeKey'
import { rewindTo, timelineEntries, truncateTimeline } from '../engine/timeline'
import { audio } from '../engine/audioEngine'
import './TimelineBar.css'

/**
 * TimelineBar - the rewind scrubber.
 *
 * Opening it pauses the world. Dragging the slider restores snapshots from the
 * ring buffer; closing truncates the abandoned future so the simulation
 * continues from where the player stopped. Resume restores the speed the world
 * had before the bar opened (and stays paused if it was already paused).
 */
export function TimelineBar() {
  const closeTimeline = useUIStore((s) => s.closeTimeline)
  const entries = timelineEntries()
  const newest = Math.max(0, entries.length - 1)
  const [index, setIndex] = useState(newest)
  const resumeScale = useRef<number | null>(null)

  useEffect(() => {
    const engine = useEngineStore.getState()
    resumeScale.current = engine.timeScale > 0 ? engine.timeScale : null
    engine.setTimeScale(0)
  }, [])

  const finish = (resume: boolean) => {
    truncateTimeline(index)
    closeTimeline()
    const scale = resumeScale.current
    if (resume && scale !== null) useEngineStore.getState().setTimeScale(scale)
  }

  useEscapeKey(true, () => finish(false))

  const scrub = (next: number) => {
    setIndex(next)
    if (rewindTo(next)) {
      // The selected creature may not exist in the restored world.
      useUIStore.getState().setSelectedCreatureId(null)
      audio.playUIClick()
    }
  }

  const secondsAgo = entries[index]?.secondsAgo ?? 0

  return (
    <div className="timeline-bar" role="dialog" aria-label="Rewind timeline">
      <div className="timeline-head">
        <RotateCcw size={18} />
        <span className="timeline-title">Rewind</span>
        <span className="timeline-ago" role="status">
          {secondsAgo === 0 ? 'now' : `${secondsAgo}s ago`}
        </span>
        <button className="timeline-close" aria-label="Close rewind" onClick={() => finish(false)}>
          <X size={18} />
        </button>
      </div>

      {entries.length === 0 ? (
        <p className="timeline-empty">Nothing to rewind yet - the timeline fills as the world runs.</p>
      ) : (
        <>
          <input
            type="range"
            className="timeline-slider"
            aria-label="Rewind position"
            min={0}
            max={newest}
            step={1}
            value={index}
            onChange={(event) => scrub(Number(event.target.value))}
          />
          <div className="timeline-scale" aria-hidden="true">
            <span>{entries[0]?.secondsAgo ?? 0}s</span>
            <span>now</span>
          </div>
        </>
      )}

      <div className="timeline-actions">
        <button className="timeline-btn" onClick={() => finish(false)}>
          Stay paused
        </button>
        <button className="timeline-btn primary" onClick={() => finish(true)}>
          Resume from here
        </button>
      </div>
    </div>
  )
}
