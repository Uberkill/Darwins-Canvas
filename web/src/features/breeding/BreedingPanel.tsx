import { useEffect, useState } from 'react'
import { worldRef } from '../../engine/worldRef'
import { breedCreatures, canBreed, previewOffspring } from '../../engine/breeding'
import './BreedingPanel.css'

/**
 * BreedingPanel - pick two living creatures, read the expected blend, breed.
 *
 * The list refreshes at 1 Hz like the other panels; the actual child is made
 * by the ordinary birth path, so the preview is an expectation and not a
 * promise (spawnBaby still mutates by up to 5%).
 */
export function BreedingPanel() {
  const [, setTick] = useState(0)
  const [aId, setAId] = useState<string | null>(null)
  const [bId, setBId] = useState<string | null>(null)

  useEffect(() => {
    const interval = setInterval(() => setTick((tick) => tick + 1), 1000)
    return () => clearInterval(interval)
  }, [])

  const world = worldRef.current
  const living = world.creatures
    .filter((creature) => creature.health > 0)
    .sort((a, b) => a.name.localeCompare(b.name))

  const a = living.find((creature) => creature.id === aId)
  const b = living.find((creature) => creature.id === bId)
  const pair = a && b ? { a, b } : null
  const check = canBreed(a, b, world.lineage)
  const preview = pair ? previewOffspring(pair.a, pair.b) : null

  const assign = (slot: 'A' | 'B', id: string) => {
    if (slot === 'A') setAId((current) => (current === id ? null : id))
    else setBId((current) => (current === id ? null : id))
  }

  return (
    <div className="breeding-panel">
      <div className="breeding-slots">
        <span className={`breeding-slot ${a ? 'filled' : ''}`}>A: {a?.name ?? 'Pick a parent'}</span>
        <span className={`breeding-slot ${b ? 'filled' : ''}`}>B: {b?.name ?? 'Pick a parent'}</span>
      </div>

      {preview && pair ? (
        <div className="breeding-preview" role="status">
          <span className="breeding-preview-title">{preview.name} - Gen {preview.generation}</span>
          <span className="breeding-preview-traits">
            {preview.size} {preview.movement} {preview.diet}
          </span>
          <span className="breeding-preview-stats">
            Speed {preview.stats.speed} - Health {preview.stats.maxHealth} - Damage {preview.stats.damage} - Sight {preview.stats.sightRadius}
          </span>
          {preview.knowledge.length > 0 && (
            <span className="breeding-preview-memes">Memes: {preview.knowledge.join(', ')}</span>
          )}
          {!check.ok && <span className="breeding-reason">{check.reason}</span>}
          <button
            className="breeding-go"
            disabled={!check.ok}
            onClick={() => {
              breedCreatures(world, pair.a.id, pair.b.id)
              setTick((tick) => tick + 1)
            }}
          >
            Breed
          </button>
        </div>
      ) : (
        <span className="breeding-hint">Assign two living creatures with the A and B buttons.</span>
      )}

      <ul className="breeding-list">
        {living.map((creature) => (
          <li key={creature.id} className="breeding-row">
            <span className="breeding-row-name">{creature.name}</span>
            <span className="breeding-row-meta">
              {creature.size} {creature.movement} {creature.diet} - Gen {creature.generation}
            </span>
            <span className="breeding-row-actions">
              <button
                className={`breeding-pick ${aId === creature.id ? 'active' : ''}`}
                aria-pressed={aId === creature.id}
                aria-label={`${creature.name} as parent A`}
                onClick={() => assign('A', creature.id)}
              >
                A
              </button>
              <button
                className={`breeding-pick ${bId === creature.id ? 'active' : ''}`}
                aria-pressed={bId === creature.id}
                aria-label={`${creature.name} as parent B`}
                onClick={() => assign('B', creature.id)}
              >
                B
              </button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
