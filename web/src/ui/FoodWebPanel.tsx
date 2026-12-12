import { useEffect, useState } from 'react'
import { Bone, Drumstick, Leaf, Sprout, Utensils } from 'lucide-react'
import { worldRef } from '../engine/worldRef'
import { buildFoodWeb, DIET_LABELS } from '../utils/foodWeb'
import type { FoodWebRow } from '../utils/foodWeb'
import { digestWorld } from '../utils/worldDigest'
import './FoodWebPanel.css'

interface Counts {
  plants: number
  meat: number
  herbivores: number
  omnivores: number
  carnivores: number
}

function readCounts(): Counts {
  const world = worldRef.current
  const digest = digestWorld(world.creatures)
  let plants = 0
  let meat = 0
  for (const plant of world.plants) {
    if (plant.type === 'MEAT') meat += 1
    else plants += 1
  }
  return {
    plants,
    meat,
    herbivores: digest.herbivores,
    omnivores: digest.omnivores,
    carnivores: digest.carnivores,
  }
}

/**
 * FoodWebPanel - live species rows inside the analytics panel.
 *
 * Polls the world at 1 Hz like the rest of the stats, so it stays cheap and
 * never couples the simulation to React.
 */
export function FoodWebPanel() {
  const [rows, setRows] = useState<FoodWebRow[]>(() => buildFoodWeb(worldRef.current.creatures))
  const [counts, setCounts] = useState<Counts>(readCounts)

  useEffect(() => {
    const interval = setInterval(() => {
      setRows(buildFoodWeb(worldRef.current.creatures))
      setCounts(readCounts())
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="food-web-panel">
      <div className="food-web-summary">
        <span className="food-pill plant"><Sprout size={14} /> {counts.plants} Plants</span>
        <span className="food-pill meat"><Bone size={14} /> {counts.meat} Meat</span>
        <span className="food-pill herbivore"><Leaf size={14} /> {counts.herbivores} Herbivores</span>
        <span className="food-pill omnivore"><Utensils size={14} /> {counts.omnivores} Omnivores</span>
        <span className="food-pill carnivore"><Drumstick size={14} /> {counts.carnivores} Carnivores</span>
      </div>

      {rows.length === 0 ? (
        <div className="food-web-empty">
          No creatures yet - release one and its species will appear here.
        </div>
      ) : (
        <ul className="food-web-rows">
          {rows.map((row) => (
            <li key={row.key} className={`food-web-row ${row.diet.toLowerCase()}`}>
              <span className="food-web-count" aria-label={`${row.count} alive`}>{row.count}</span>
              <div className="food-web-species">
                <div className="food-web-name">
                  {DIET_LABELS[row.diet]} · {row.movement.charAt(0) + row.movement.slice(1).toLowerCase()} · {row.size.charAt(0) + row.size.slice(1).toLowerCase()}
                </div>
                <div className="food-web-links">
                  <span className="food-web-eats">Eats: {row.eats.join(', ')}</span>
                  <span className="food-web-prey">Eaten by: {row.eatenBy.join(', ')}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
