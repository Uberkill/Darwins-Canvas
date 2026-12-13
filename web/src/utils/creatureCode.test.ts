import { describe, expect, it } from 'vitest'
import { decodeCreatureCode, encodeCreatureCode } from './creatureCode'
import type { CreatureCodePayload } from './creatureCode'
import { encodeShareCode } from './shareCode'
import type { Decal } from '../types'

const payload: CreatureCodePayload = {
  kind: 'creature',
  name: 'Fang',
  diet: 'CARNIVORE',
  movement: 'PACER',
  size: 'LARGE',
  kills: 9,
  foodEaten: 2,
  age: 210,
  drawingData: 'data:image/png;base64,abc',
  decals: [{ type: 'EYE', style: 'round', x: 1, y: 2, scale: 1, rotation: 0 }],
  insightTitle: 'Apex',
}

describe('creatureCode', () => {
  it('round-trips a creature payload', async () => {
    const code = await encodeCreatureCode(payload)

    await expect(decodeCreatureCode(code)).resolves.toEqual(payload)
  })

  it('drops malformed decals and clamps counters', async () => {
    const code = await encodeCreatureCode({
      ...payload,
      kills: -4,
      decals: [
        { type: 'EYE' },
        { type: 'WING', style: 'x', x: 0, y: 0, scale: 1, rotation: 0 },
      ] as unknown as Decal[],
    })

    const decoded = await decodeCreatureCode(code)

    expect(decoded.decals).toEqual([])
    expect(decoded.kills).toBe(0)
  })

  it('rejects foreign payloads field by field', async () => {
    const notCreature = await encodeShareCode(JSON.stringify({ kind: 'world' }))
    await expect(decodeCreatureCode(notCreature)).rejects.toThrow(/does not hold a creature/)

    const noDrawing = await encodeShareCode(JSON.stringify({ ...payload, drawingData: '' }))
    await expect(decodeCreatureCode(noDrawing)).rejects.toThrow(/no drawing/)

    const badDiet = await encodeShareCode(JSON.stringify({ ...payload, diet: 'PLANT' }))
    await expect(decodeCreatureCode(badDiet)).rejects.toThrow(/unknown diet/)

    const notJson = await encodeShareCode('hello')
    await expect(decodeCreatureCode(notJson)).rejects.toThrow(/not a creature code/)
  })
})
