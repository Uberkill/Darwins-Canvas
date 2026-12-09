import { computeCollectionSets } from './collectionSets'
import type { CollectionMeta } from './collectionDB'
import './CollectionSetsStrip.css'

interface Props {
  metadata: CollectionMeta[]
}

export function CollectionSetsStrip({ metadata }: Props) {
  const sets = computeCollectionSets(metadata)
  const items = [sets.diet, sets.movement, sets.size, sets.species]

  return (
    <div className="collection-sets-strip" aria-label="Collection sets">
      {items.map((set) => (
        <span
          key={set.id}
          className={`collection-set-chip ${set.complete ? 'complete' : ''}`}
          title={set.complete ? `${set.label} set complete!` : `${set.owned} of ${set.total} ${set.label.toLowerCase()} collected`}
        >
          {set.label} {set.owned}/{set.total}
        </span>
      ))}
    </div>
  )
}
