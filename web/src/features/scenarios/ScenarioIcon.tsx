import { Sun, Crown, Scale, Calendar } from 'lucide-react'
import type { ScenarioIconName } from './scenarioTypes'

interface Props {
  name: ScenarioIconName
  size?: number
}

export function ScenarioIcon({ name, size = 28 }: Props) {
  switch (name) {
    case 'Sun': return <Sun size={size} />
    case 'Crown': return <Crown size={size} />
    case 'Scale': return <Scale size={size} />
    case 'Calendar': return <Calendar size={size} />
    default: return <Sun size={size} />
  }
}
