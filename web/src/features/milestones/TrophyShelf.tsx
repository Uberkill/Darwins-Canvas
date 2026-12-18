import { useEffect, useState } from 'react'
import { MILESTONES } from './milestoneDefinitions'
import { MilestoneIcon } from './MilestoneIcon'
import { ALBUM_REWARD, useMilestoneStore } from './useMilestoneStore'
import { useRewardsStore } from '../rewards/useRewardsStore'
import './TrophyShelf.css'

/**
 * TrophyShelf - the achievements album in the Darwinpedia.
 *
 * The chip row is the at-a-glance shelf; the album expands it into readable
 * cards. Filling the album pays a one-time bonus from the milestone store.
 */
export function TrophyShelf() {
  const unlocked = useMilestoneStore((s) => s.unlocked)
  const load = useMilestoneStore((s) => s.load)
  const points = useRewardsStore((s) => s.points)
  const spent = useRewardsStore((s) => s.spent)
  const loadRewards = useRewardsStore((s) => s.load)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    load()
    loadRewards()
  }, [load, loadRewards])

  const earned = MILESTONES.filter((milestone) => unlocked.has(milestone.id)).length
  const complete = earned === MILESTONES.length

  return (
    <div className="trophy-shelf" aria-label="Achievements album">
      <div className="trophy-shelf-header">
        <span>Achievements</span>
        <span className="trophy-shelf-count">{earned}/{MILESTONES.length}</span>
        <span className="trophy-shelf-points">{points - spent} RP</span>
        <button
          className="trophy-shelf-toggle"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? 'Hide album' : 'Open album'}
        </button>
      </div>

      <div className="trophy-shelf-row">
        {MILESTONES.map((milestone) => {
          const isUnlocked = unlocked.has(milestone.id)
          return (
            <div
              key={milestone.id}
              className={`trophy-chip ${isUnlocked ? 'unlocked' : 'locked'}`}
              title={isUnlocked ? `${milestone.name} - ${milestone.description}` : 'Locked milestone'}
              role="img"
              aria-label={isUnlocked ? milestone.name : 'Locked milestone'}
            >
              <MilestoneIcon name={milestone.icon} size={18} />
            </div>
          )
        })}
      </div>

      {open && (
        <ul className="trophy-album">
          {MILESTONES.map((milestone) => {
            const isUnlocked = unlocked.has(milestone.id)
            return (
              <li key={milestone.id} className={`trophy-card ${isUnlocked ? 'unlocked' : 'locked'}`}>
                <MilestoneIcon name={milestone.icon} size={22} />
                <span className="trophy-card-name">{isUnlocked ? milestone.name : '???'}</span>
                <span className="trophy-card-desc">
                  {isUnlocked ? milestone.description : 'Keep exploring to reveal this achievement.'}
                </span>
                <span className="trophy-card-reward">{milestone.reward} RP</span>
              </li>
            )
          })}
        </ul>
      )}

      {complete && (
        <span className="trophy-album-complete" role="status">
          Album complete - {ALBUM_REWARD} RP bonus claimed
        </span>
      )}
    </div>
  )
}
