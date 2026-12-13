/**
 * shareCode.ts - turns an exported save's JSON into a pasteable code.
 *
 * Deflate-raw when the browser has CompressionStream (all evergreen browsers),
 * plain UTF-8 otherwise. The prefix says which, so a code always decodes in the
 * environment that made it and a compressed code fails loudly on an old one
 * instead of producing garbage.
 */
const PLAIN_PREFIX = 'DC1-'
const DEFLATED_PREFIX = 'DC1Z-'

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000 // String.fromCharCode blows the stack on huge spreads
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function base64UrlToBytes(code: string): Uint8Array<ArrayBuffer> {
  const padded = code.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4))
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

async function pipe(
  bytes: Uint8Array<ArrayBuffer>,
  stream: TransformStream<BufferSource, Uint8Array>,
): Promise<Uint8Array> {
  const writer = stream.writable.getWriter()
  void writer.write(bytes)
  void writer.close()

  const reader = stream.readable.getReader()
  const chunks: Uint8Array[] = []
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
  }

  const out = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0))
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.length
  }
  return out
}

export async function encodeShareCode(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text)
  if (typeof CompressionStream === 'function') {
    const deflated = await pipe(bytes, new CompressionStream('deflate-raw'))
    return DEFLATED_PREFIX + bytesToBase64Url(deflated)
  }
  return PLAIN_PREFIX + bytesToBase64Url(bytes)
}

export async function decodeShareCode(code: string): Promise<string> {
  const trimmed = code.trim()
  const deflated = trimmed.startsWith(DEFLATED_PREFIX)
  if (!deflated && !trimmed.startsWith(PLAIN_PREFIX)) {
    throw new Error('Not a Darwin\'s Canvas share code.')
  }

  const body = base64UrlToBytes(trimmed.slice(deflated ? DEFLATED_PREFIX.length : PLAIN_PREFIX.length))
  if (!deflated) return new TextDecoder().decode(body)

  if (typeof DecompressionStream !== 'function') {
    throw new Error('This share code needs a newer browser to unpack.')
  }
  return new TextDecoder().decode(await pipe(body, new DecompressionStream('deflate-raw')))
}
