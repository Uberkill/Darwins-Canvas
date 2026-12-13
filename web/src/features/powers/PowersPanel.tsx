import { useEffect, useState } from 'react'
import { worldRef } from '../../engine/worldRef'
import { buyPower, canBuyPower, hasPower, powerResource, POWER_NODES } from '../../engine/powers'
import type { PowerNode } from '../../engine/powers'
import {
  bringRain, canBringRain, canStrikeMeteor, strikeMeteor,
  METEOR_COST, RAIN_COST,
} from '../../engine/divineActs'
import { usePlainCopy } from '../../utils/plainCopy'
import './PowersPanel.css'

const BRANCHES = ['FAITH', 'FEAR'] as const

const BRANCH_TITLES: Record<(typeof BRANCHES)[number], { normal: string; simple: string }> = {
  FAITH: { normal: 'Faith - Benevolence', simple: 'Faith - Kindness' },
  FEAR: { normal: 'Fear - Dominion', simple: 'Fear - Power' },
}

/**
 * PowersPanel - the devotion tree in the pause menu.
 *
 * Reads worldRef at 1 Hz like the other panels; buying spends the world's
 * devotion pool through the engine, then forces a re-read.
 */
export function PowersPanel() {
  const [, setTick] = useState(0)
  const plain = usePlainCopy()
  useEffect(() => {
    const interval = setInterval(() => setTick((tick) => tick + 1), 1000)
    return () => clearInterval(interval)
  }, [])

  const world = worldRef.current
  const pool = world.devotion

  const requirementName = (node: PowerNode): string =>
    POWER_NODES.find((entry) => entry.id === node.requires)?.name ?? 'a lower power'

  return (
    <div className="powers-panel">
      <div className="powers-pool" aria-label={`Faith ${pool.faith}, Fear ${pool.fear}`}>
        <span className="powers-pool-item faith">Faith {pool.faith}</span>
        <span className="powers-pool-item fear">Fear {pool.fear}</span>
      </div>

      <section className="powers-acts" aria-label="Divine acts">
        <h3 className="powers-branch-title">{plain('Divine acts - spend now', 'God actions - use now')}</h3>
        <div className="powers-act-row">
          <button
            className="power-buy"
            disabled={!canBringRain(world)}
            title="30 seconds of rain over the whole world"
            onClick={() => { if (bringRain(world)) setTick((tick) => tick + 1) }}
          >
            {plain('Bring rain', 'Make rain')} - {RAIN_COST} faith
          </button>
          <button
            className="power-buy"
            disabled={!canStrikeMeteor(world)}
            title="At the centre of your view"
            onClick={() => { if (strikeMeteor(world)) setTick((tick) => tick + 1) }}
          >
            {plain('Strike a meteor', 'Drop a meteor')} - {METEOR_COST} fear
          </button>
        </div>
      </section>

      {BRANCHES.map((branch) => (
        <section key={branch} className={`powers-branch ${branch.toLowerCase()}`}>
          <h3 className="powers-branch-title">
            {plain(BRANCH_TITLES[branch].normal, BRANCH_TITLES[branch].simple)}
          </h3>
          <ul className="powers-nodes">
            {POWER_NODES.filter((node) => node.branch === branch).map((node) => {
              const owned = hasPower(world, node.id)
              const locked = !!node.requires && !hasPower(world, node.requires)
              return (
                <li key={node.id} className={`power-node ${owned ? 'owned' : locked ? 'locked' : ''}`}>
                  <span className="power-name">{node.name}</span>
                  <span className="power-desc">{plain(node.description, node.simpleDescription ?? node.description)}</span>
                  {owned ? (
                    <span className="power-state">Unlocked</span>
                  ) : (
                    <button
                      className="power-buy"
                      disabled={!canBuyPower(world, node)}
                      onClick={() => {
                        if (buyPower(world, node.id)) setTick((tick) => tick + 1)
                      }}
                    >
                      {locked
                        ? `Requires ${requirementName(node)}`
                        : `Buy - ${node.cost} ${powerResource(node)}`}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
