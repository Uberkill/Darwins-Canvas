import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  getPostcardCaption, gradeColor, drawPostcard, canvasToBlob, downloadBlob, shareOrDownloadPostcard,
} from './postcard'
import { stubCanvasContext } from '../test/fakeCanvas'
import type { Creature, WorldState } from '../types'

const creature = (diet: Creature['diet'], generation = 1): Creature => ({
  id: `${diet}-${Math.random()}`,
  diet,
  movement: 'CRAWLER',
  size: 'MEDIUM',
  generation,
} as Creature)

const asWorld = (creatures: Creature[], totalTime = 150): WorldState => ({
  totalTime,
  creatures,
} as WorldState)

/** Three creatures, one per diet, generation 2 -> grade C. */
const mixedWorld = () =>
  asWorld([creature('HERBIVORE', 2), creature('CARNIVORE'), creature('OMNIVORE')])

describe('postcard', () => {
  it('builds a caption from the world digest', () => {
    const caption = getPostcardCaption(mixedWorld(), 'My Terrarium')
    expect(caption.title).toBe('My Terrarium')
    expect(caption.subtitle).toBe('Day 2 - 2 min of evolution')
    expect(caption.stats).toBe('H 1  C 1  O 1  -  Gen 2')
    expect(caption.grade).toBe('Biodiversity C')
  })

  it('carries a saga chapter when the caller has one', () => {
    const caption = getPostcardCaption(mixedWorld(), 'My Terrarium', 'The Long Drought')
    expect(caption.chapter).toBe('The Long Drought')
  })

  it('rolls the day counter over with the day-night cycle', () => {
    const caption = getPostcardCaption(asWorld([], 900), 'Long Haul')
    expect(caption.subtitle.startsWith('Day 8')).toBe(true)
  })

  it('gives each grade a distinct color', () => {
    const colors = (['S', 'A', 'B', 'C', 'D'] as const).map(gradeColor)
    expect(new Set(colors).size).toBe(5)
  })
})

describe('drawPostcard', () => {
  beforeEach(() => {
    stubCanvasContext()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('composites the source canvas with a caption strip', () => {
    const source = document.createElement('canvas')
    source.width = 800
    source.height = 600
    const world = mixedWorld()

    const out = drawPostcard(source, world, 'My Terrarium')

    expect(out.width).toBe(800)
    expect(out.height).toBe(600)
    const ctx = out.getContext('2d') as any
    expect(ctx.drawImage).toHaveBeenCalledWith(source, 0, 0)
    // 13% of 600 = 78 -> the 80px minimum strip, anchored to the bottom.
    expect(ctx.fillRect).toHaveBeenCalledWith(0, 520, 800, 80)
    expect(ctx.fillText).toHaveBeenCalledWith('My Terrarium', 13, 537)
    expect(ctx.fillText).toHaveBeenCalledWith('Day 2 - 2 min of evolution', 13, expect.any(Number))
    expect(ctx.fillText).toHaveBeenCalledWith('H 1  C 1  O 1  -  Gen 2', 787, expect.any(Number))
    expect(ctx.fillText).toHaveBeenCalledWith('BIODIVERSITY C', 787, expect.any(Number))
    expect(ctx.fillStyle).toBe(gradeColor('C'))
  })

  it('draws a saga chapter in a taller caption bar', () => {
    const source = document.createElement('canvas')
    source.width = 800
    source.height = 600

    const out = drawPostcard(source, mixedWorld(), 'My Terrarium', 'The Long Drought')

    const ctx = out.getContext('2d') as any
    expect(ctx.fillRect).toHaveBeenCalledWith(0, 496, 800, 104)
    expect(ctx.fillText).toHaveBeenCalledWith('The Long Drought', 17, expect.any(Number))
  })

  it('returns the blank canvas when no context is available', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null as never)
    const source = document.createElement('canvas')
    source.width = 400
    source.height = 300

    const out = drawPostcard(source, mixedWorld(), 'No Context')

    expect(out.width).toBe(400)
    expect(out.height).toBe(300)
  })
})

describe('postcard export', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('resolves a canvas blob', async () => {
    const blob = new Blob(['png'])
    const canvas = { toBlob: (cb: (b: Blob | null) => void) => cb(blob) } as unknown as HTMLCanvasElement

    await expect(canvasToBlob(canvas)).resolves.toBe(blob)
  })

  it('downloads a blob as a file link and revokes the URL later', () => {
    vi.useFakeTimers()
    vi.stubGlobal('URL', { ...URL, createObjectURL: vi.fn(() => 'blob:url'), revokeObjectURL: vi.fn() })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    downloadBlob(new Blob(['png']), 'card.png')

    expect(URL.createObjectURL).toHaveBeenCalled()
    expect(click).toHaveBeenCalled()
    expect(URL.revokeObjectURL).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:url')
  })

  it('shares through the native sheet when files are supported', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { share, canShare: () => true })
    const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    await shareOrDownloadPostcard(new Blob(['png']), 'card.png', 'Title')

    expect(share).toHaveBeenCalledWith(expect.objectContaining({ title: 'Title' }))
    expect(download).not.toHaveBeenCalled()
  })

  it('falls back to a download when the share sheet is rejected', async () => {
    const share = vi.fn().mockRejectedValue(new DOMException('nope', 'NotAllowedError'))
    vi.stubGlobal('navigator', { share, canShare: () => true })
    vi.stubGlobal('URL', { ...URL, createObjectURL: vi.fn(() => 'blob:url'), revokeObjectURL: vi.fn() })
    const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    await shareOrDownloadPostcard(new Blob(['png']), 'card.png', 'Title')

    expect(download).toHaveBeenCalled()
  })

  it('stays silent when the user cancels the share sheet', async () => {
    const share = vi.fn().mockRejectedValue(new DOMException('cancelled', 'AbortError'))
    vi.stubGlobal('navigator', { share, canShare: () => true })
    const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    await shareOrDownloadPostcard(new Blob(['png']), 'card.png', 'Title')

    expect(download).not.toHaveBeenCalled()
  })

  it('downloads when the browser cannot share files', async () => {
    vi.stubGlobal('navigator', { canShare: () => false })
    vi.stubGlobal('URL', { ...URL, createObjectURL: vi.fn(() => 'blob:url'), revokeObjectURL: vi.fn() })
    const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    await shareOrDownloadPostcard(new Blob(['png']), 'card.png', 'Title')

    expect(download).toHaveBeenCalled()
  })
})
