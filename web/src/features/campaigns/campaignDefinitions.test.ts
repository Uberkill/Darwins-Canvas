import { describe, expect, it } from 'vitest'
import { CAMPAIGNS, campaignChapter, currentChapter } from './campaignDefinitions'

describe('campaignDefinitions', () => {
  it('builds chapters as campaign scenarios', () => {
    const chapters = CAMPAIGNS[0].chapters

    expect(chapters).toHaveLength(3)
    for (const chapter of chapters) {
      expect(chapter.scenario.id).toBe(chapter.id)
      expect(chapter.scenario.scoreKey).toBe(chapter.id)
      expect(chapter.scenario.isDaily).toBe(false)
    }
    expect(new Set(chapters.map((chapter) => chapter.id)).size).toBe(3)
  })

  it('finds the current chapter from progress', () => {
    const chapters = CAMPAIGNS[0].chapters

    expect(currentChapter([])?.id).toBe(chapters[0].id)
    expect(currentChapter([chapters[0].id])?.id).toBe(chapters[1].id)
    expect(currentChapter(chapters.map((chapter) => chapter.id))?.id).toBe(chapters[2].id)
  })

  it('looks a chapter up by id', () => {
    const first = CAMPAIGNS[0].chapters[0]

    expect(campaignChapter(first.id)).toMatchObject({ chapter: { id: first.id }, index: 0 })
    expect(campaignChapter('nope')).toBeUndefined()
  })
})
