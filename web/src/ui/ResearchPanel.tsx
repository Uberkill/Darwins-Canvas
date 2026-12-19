import { useEffect } from 'react'
import type { ReactNode } from 'react'
import {
  Check, FlaskConical, Sprout, Target, PawPrint, Flower2, Trees, Eye, Smile, Paintbrush, Lock,
} from 'lucide-react'
import { useRewardsStore } from '../features/rewards/useRewardsStore'
import { useUIStore } from '../store/useUIStore'
import {
  RESEARCH_NODES, RESEARCH_TIER_LABELS,
} from '../features/research/researchConfig'
import type { ResearchIcon, ResearchNode } from '../features/research/researchConfig'
import {
  availablePoints, canAffordNode, isNodeAvailable, isNodeOwned, purchaseResearchNode, researchNode,
} from '../features/research/researchEffects'
import './ResearchPanel.css'

const ICONS: Record<ResearchIcon, ReactNode> = {
  sprout: <Sprout size={22} />,
  target: <Target size={22} />,
  paw: <PawPrint size={22} />,
  flower: <Flower2 size={22} />,
  trees: <Trees size={22} />,
  eye: <Eye size={22} />,
  smile: <Smile size={22} />,
  brush: <Paintbrush size={22} />,
}

function NodeCard({ node, unlocks, balance }: { node: ResearchNode; unlocks: string[]; balance: number }) {
  const requestConfirm = useUIStore((state) => state.requestConfirm)
  const owned = isNodeOwned(unlocks, node)
  const available = isNodeAvailable(unlocks, node)
  const affordable = canAffordNode(balance, node)
  const prerequisite = node.prerequisite ? researchNode(node.prerequisite) : undefined

  let action: ReactNode
  if (owned) {
    action = (
      <span className="research-node-state owned">
        <Check size={14} strokeWidth={4} /> Researched
      </span>
    )
  } else if (!available) {
    action = (
      <span className="research-node-state locked">
        <Lock size={12} /> Requires {prerequisite?.name ?? 'an earlier node'}
      </span>
    )
  } else {
    action = (
      <button
        className="research-buy-btn"
        onClick={() => {
          requestConfirm(`Research "${node.name}" for ${node.cost} RP?`, () => {
            void purchaseResearchNode(node.id)
          })
        }}
        disabled={!affordable}
        aria-label={`${affordable ? 'Research' : 'Need'} ${node.cost} RP for ${node.name}`}
      >
        {affordable ? `Research - ${node.cost} RP` : `Need ${node.cost} RP`}
      </button>
    )
  }

  return (
    <article className={`research-node ${owned ? 'owned' : available ? 'available' : 'locked'}`}>
      <div className="research-node-icon" aria-hidden="true">{ICONS[node.icon]}</div>
      <div className="research-node-body">
        <div className="research-node-head">
          <h4>{node.name}</h4>
          <span className="research-node-cost">{node.cost} RP</span>
        </div>
        <p>{node.description}</p>
        {action}
      </div>
    </article>
  )
}

/**
 * ResearchPanel - spend Research Points on permanent unlocks.
 *
 * Lives in the pause menu next to the journal and settings. The rewards store
 * owns the balance; this panel only renders the tree and enforces its shape.
 */
export function ResearchPanel() {
  const points = useRewardsStore((state) => state.points)
  const spent = useRewardsStore((state) => state.spent)
  const unlocks = useRewardsStore((state) => state.unlocks)
  const loaded = useRewardsStore((state) => state.loaded)
  const load = useRewardsStore((state) => state.load)

  useEffect(() => { void load() }, [load])

  const balance = availablePoints(points, spent)

  return (
    <div className="research-panel">
      <div className="research-balance" role="status" aria-label="Research points">
        <FlaskConical size={20} />
        <span className="research-balance-amount">{loaded ? `${balance} RP` : 'Loading...'}</span>
        <span className="research-balance-detail">available</span>
      </div>

      {([1, 2, 3] as const).map((tier) => (
        <section key={tier} className="research-tier" aria-label={RESEARCH_TIER_LABELS[tier]}>
          <h3>{RESEARCH_TIER_LABELS[tier]}</h3>
          {RESEARCH_NODES.filter((node) => node.tier === tier).map((node) => (
            <NodeCard key={node.id} node={node} unlocks={unlocks} balance={balance} />
          ))}
        </section>
      ))}
    </div>
  )
}
