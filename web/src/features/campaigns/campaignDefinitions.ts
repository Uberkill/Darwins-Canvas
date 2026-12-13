import { SCENARIOS } from '../scenarios/scenarioDefinitions'
import type { Scenario } from '../scenarios/scenarioTypes'

/**
 * campaignDefinitions.ts - story chapters built on the expedition engine.
 *
 * A chapter is just a Scenario with a campaign id: the picker, the runner and
 * the result modal need no special case. Progress is kept separately (see
 * useCampaignStore), so a chapter can be replayed without losing the story.
 */
export interface CampaignChapter {
  id: string
  title: string
  intro: string
  outro: string
  scenario: Scenario
}

export interface Campaign {
  id: string
  title: string
  tagline: string
  chapters: CampaignChapter[]
}

const CAMPAIGN_ID = 'first-people'

function chapter(index: number, title: string, intro: string, outro: string): CampaignChapter {
  const base = SCENARIOS[index % SCENARIOS.length]
  const id = `campaign:${CAMPAIGN_ID}:${index + 1}`
  return {
    id,
    title,
    intro,
    outro,
    scenario: {
      ...base,
      id,
      scoreKey: id,
      name: title,
      tagline: intro,
      isDaily: false,
    },
  }
}

export const CAMPAIGNS: Campaign[] = [
  {
    id: CAMPAIGN_ID,
    title: 'The First People',
    tagline: 'Three trials that carry one terrarium from survival to society.',
    chapters: [
      chapter(
        0, 'Chapter 1 - The Long Drought',
        'Can a handful of creatures outlast a dry season?',
        'They did. The rains returned, and with them the first generation born of your hand.',
      ),
      chapter(
        1, 'Chapter 2 - The Hunters',
        'The predators grow bold. Keep every diet alive.',
        'The hunters learned restraint and the herds learned to run. The valley held.',
      ),
      chapter(
        2, 'Chapter 3 - The Settlement',
        'A growing people need somewhere to stay.',
        'A camp became a village. The first people had a home.',
      ),
    ],
  },
]

export function campaignChapter(id: string): { campaign: Campaign; chapter: CampaignChapter; index: number } | undefined {
  for (const campaign of CAMPAIGNS) {
    const index = campaign.chapters.findIndex((entry) => entry.id === id)
    if (index >= 0) return { campaign, chapter: campaign.chapters[index], index }
  }
  return undefined
}

/** The first chapter not yet completed, or the last one once the story is done. */
export function currentChapter(completed: readonly string[]): CampaignChapter | undefined {
  const campaign = CAMPAIGNS[0]
  if (!campaign) return undefined
  return campaign.chapters.find((entry) => !completed.includes(entry.id)) ??
    campaign.chapters[campaign.chapters.length - 1]
}
