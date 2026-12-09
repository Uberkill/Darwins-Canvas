import { useSyncExternalStore } from 'react'
import { worldRef } from '../engine/worldRef'
import { biodiversityIndex, gradeForBiodiversity, type BiodiversityGrade } from '../utils/worldDigest'

/**
 * Polls the world once per second and returns its biodiversity grade.
 *
 * The snapshot is a plain string, so React's Object.is comparison skips
 * re-renders while the grade is stable.
 */
function subscribe(onChange: () => void): () => void {
  const interval = setInterval(onChange, 1000)
  return () => clearInterval(interval)
}

function getGrade(): BiodiversityGrade {
  return gradeForBiodiversity(biodiversityIndex(worldRef.current.creatures))
}

export function useEcosystemGrade(): BiodiversityGrade {
  return useSyncExternalStore(subscribe, getGrade)
}
