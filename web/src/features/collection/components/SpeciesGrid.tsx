import React from 'react'
import type { CollectionMeta } from '../collectionDB'
import { SPECIES_CARDS, speciesKey } from '../speciesCards'

interface Props {
  metadata: CollectionMeta[]
}

/**
 * The species shelf of the Darwinpedia: one card per archetype, with its
 * real-world parallel revealed once the player has collected that species.
 */
export const SpeciesGrid: React.FC<Props> = ({ metadata }) => {
  const owned = new Set(metadata.map((entry) => speciesKey(entry.diet, entry.movement, entry.size)))
  const documented = SPECIES_CARDS.filter((card) => owned.has(card.key)).length

  return (
    <div className="species-grid-wrap">
      <p className="species-grid-count" role="status">
        {documented} of {SPECIES_CARDS.length} species documented
      </p>
      <ul className="species-grid">
        {SPECIES_CARDS.map((card) => {
          const unlocked = owned.has(card.key)
          return (
            <li key={card.key} className={`species-card ${unlocked ? 'owned' : 'locked'}`}>
              <span className="species-name">{unlocked ? card.name : 'Undiscovered'}</span>
              {unlocked ? (
                <>
                  <span className="species-parallel">{card.title}</span>
                  <span className="species-text">{card.text}</span>
                </>
              ) : (
                <span className="species-text">Collect this archetype to read its real-world parallel.</span>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
