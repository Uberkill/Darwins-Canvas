import { Swords, Crown, Users, Dna, Scale, Sun, Skull } from 'lucide-react'
import type { MilestoneIconName } from './milestoneDefinitions'

interface Props {
  name: MilestoneIconName
  size?: number
}

export function MilestoneIcon({ name, size = 20 }: Props) {
  switch (name) {
    case 'Swords': return <Swords size={size} />
    case 'Crown': return <Crown size={size} />
    case 'Users': return <Users size={size} />
    case 'Dna': return <Dna size={size} />
    case 'Scale': return <Scale size={size} />
    case 'Sun': return <Sun size={size} />
    case 'Skull': return <Skull size={size} />
    default: return <Crown size={size} />
  }
}
