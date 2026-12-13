import { describe, expect, it } from 'vitest'
import { decodeShareCode, encodeShareCode } from './shareCode'

describe('shareCode', () => {
  it('round-trips a save payload', async () => {
    const text = JSON.stringify({ version: 13, creatures: [{ id: 'a' }], powers: ['kind-hands'] })

    const code = await encodeShareCode(text)

    expect(code.startsWith('DC1')).toBe(true)
    await expect(decodeShareCode(code)).resolves.toBe(text)
  })

  it('round-trips a large payload through the chunked base64', async () => {
    const text = 'x'.repeat(200_000)

    const code = await encodeShareCode(text)

    await expect(decodeShareCode(code)).resolves.toBe(text)
  })

  it('trims surrounding whitespace', async () => {
    const code = await encodeShareCode('{"a":1}')

    await expect(decodeShareCode(`  ${code}  `)).resolves.toBe('{"a":1}')
  })

  it('rejects foreign codes', async () => {
    await expect(decodeShareCode('NOPE')).rejects.toThrow(/share code/)
  })
})
