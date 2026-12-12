import { LEGEND_AGE, LEGEND_KILLS, LEGEND_LEVEL, useHallOfFameStore } from './useHallOfFameStore'
import './HallOfFameGrid.css'

/**
 * The Legends shelf of the Darwinpedia: the strongest creatures ever lost,
 * across every world this browser has played.
 */
export function HallOfFameGrid() {
  const entries = useHallOfFameStore((state) => state.entries)

  if (entries.length === 0) {
    return (
      <p className="hall-empty">
        No legends yet - a creature earns its place with {LEGEND_KILLS} kills,
        {' '}{LEGEND_AGE} seconds of life or level {LEGEND_LEVEL}.
      </p>
    )
  }

  return (
    <div className="hall-wrap">
      <p className="hall-count" role="status">
        {entries.length} legend{entries.length === 1 ? '' : 's'} remembered
      </p>
      <ul className="hall-grid">
        {entries.map((entry, index) => (
          <li key={entry.id} className="hall-card">
            <span className="hall-rank">#{index + 1}</span>
            <span className="hall-name">{entry.name}</span>
            <span className="hall-traits">
              {entry.size} {entry.movement} {entry.diet}
              {entry.clanName ? ` - ${entry.clanName}` : ''}
            </span>
            <span className="hall-stats">
              Kills {entry.kills} - Level {entry.level} - Age {entry.age}s - Gen {entry.generation}
            </span>
            <span className="hall-epitaph">{entry.epitaph}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
