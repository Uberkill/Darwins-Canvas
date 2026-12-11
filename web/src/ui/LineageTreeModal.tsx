import { useRef } from 'react'
import { X, GitBranch } from 'lucide-react'
import { worldRef } from '../engine/worldRef'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { useEscapeKey } from '../hooks/useEscapeKey'
import { buildLineageTree, type LineageRow } from '../utils/lineageTree'
import './LineageTreeModal.css'

interface Props {
  focusId: string
  onClose: () => void
}

function Row({ row }: { row: LineageRow }) {
  return (
    <div className="lineage-row" style={{ marginLeft: `${Math.min(8, Math.abs(row.depth)) * 18}px` }}>
      <span className={`lineage-dot ${row.isAlive ? 'alive' : 'dead'}`} aria-hidden="true" />
      <span className="lineage-name">{row.node.name}</span>
      <span className="lineage-meta">
        Gen {row.node.generation} - {row.node.diet.toLowerCase()}
        {row.node.diedAt !== undefined ? ' - perished' : ''}
      </span>
    </div>
  )
}

/**
 * The full family tree around one creature: its recorded ancestors and its
 * descendants, drawn from the bounded lineage registry.
 */
export function LineageTreeModal({ focusId, onClose }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  useFocusTrap(containerRef, true)
  useEscapeKey(true, onClose)

  const livingIds = new Set(worldRef.current.creatures.map((c) => c.id))
  const tree = buildLineageTree(worldRef.current.lineage, livingIds, focusId)
  const isEmpty = tree.ancestors.length === 0 && tree.descendants.length === 0

  return (
    <div className="lineage-backdrop">
      <div className="lineage-panel" role="dialog" aria-modal="true" aria-label="Family tree" ref={containerRef}>
        <header className="lineage-header">
          <div>
            <h2 className="lineage-title">
              <GitBranch size={20} /> Family Tree
            </h2>
            <p className="lineage-subtitle">
              {tree.focus ? `${tree.focus.node.name} - Generation ${tree.focus.node.generation}` : 'Unknown creature'}
            </p>
          </div>
          <button className="btn-close" onClick={onClose} aria-label="Close family tree">
            <X size={22} />
          </button>
        </header>

        <div className="lineage-scroll">
          {isEmpty && (
            <div className="lineage-empty">No recorded family yet - lineage fills in as this creature's descendants are born.</div>
          )}

          {tree.ancestors.length > 0 && (
            <section className="lineage-section">
              <h3 className="lineage-section-title">Ancestors</h3>
              {tree.ancestors.map((row) => <Row key={row.node.id} row={row} />)}
            </section>
          )}

          {tree.focus && (
            <section className="lineage-section">
              <h3 className="lineage-section-title">This creature</h3>
              <div className="lineage-row focus">
                <span className={`lineage-dot ${tree.focus.isAlive ? 'alive' : 'dead'}`} aria-hidden="true" />
                <span className="lineage-name">{tree.focus.node.name}</span>
                <span className="lineage-meta">
                  Gen {tree.focus.node.generation} - {tree.focus.node.diet.toLowerCase()}
                </span>
              </div>
            </section>
          )}

          {tree.descendants.length > 0 && (
            <section className="lineage-section">
              <h3 className="lineage-section-title">Descendants ({tree.descendants.length})</h3>
              {tree.descendants.map((row) => <Row key={row.node.id} row={row} />)}
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
