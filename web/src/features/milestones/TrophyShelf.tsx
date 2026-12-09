import { useEffect } from 'react'
import { MILESTONES } from './milestoneDefinitions'
import { MilestoneIcon } from './MilestoneIcon'
import { useMilestoneStore } from './useMilestoneStore'
import { useRewardsStore } from '../rewards/useRewardsStore'
import './TrophyShelf.css'

export function TrophyShelf() {
  const unlocked = useMilestoneStore((s) => s.unlocked)
  const load = useMilestoneStore((s) => s.load)
  const points = useRewardsStore((s) => s.points)
  const spent = useRewardsStore((s) => s.spent)
  const loadRewards = useRewardsStore((s) => s.load)

  useEffect(() => {
    load()
    loadRewards()
  }, [load, loadRewards])

  const earned = MILESTONES.filter((milestone) => unlocked.has(milestone.id)).length

  return (
    <div className="trophy-shelf" aria-label="Milestones">
      <div className="trophy-shelf-header">
        <span>Trophy Shelf</span>
        <span className="trophy-shelf-count">{earned}/{MILESTONES.length}</span>
        <span className="trophy-shelf-points">{points - spent} RP</span>
      </div>
      <div className="trophy-shelf-row">
        {MILESTONES.map((milestone) => {
          const isUnlocked = unlocked.has(milestone.id)
          return (
            <div
              key={milestone.id}
              className={`trophy-chip ${isUnlocked ? 'unlocked' : 'locked'}`}
              title={isUnlocked ? `${milestone.name} - ${milestone.description}` : 'Locked milestone'}
              aria-label={isUnlocked ? milestone.name : 'Locked milestone'}
            >
              <MilestoneIcon name={milestone.icon} size={18} />
            </div>
          )
        })}
      </div>
    </div>
  )
}
