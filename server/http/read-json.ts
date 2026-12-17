export class BodyTooLarge extends Error {}

// Enforce the limit while reading, including when Content-Length is absent.
export async function readBoundedJson(request: Request, maxBytes: number): Promise<unknown> {
  if (Number(request.headers.get('content-length')) > maxBytes) throw new BodyTooLarge()
  const reader = request.body?.getReader()
  if (!reader) throw new Error('Missing body')
  let size = 0
  const chunks: Uint8Array[] = []
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > maxBytes) {
        await reader.cancel()
        throw new BodyTooLarge()
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  return JSON.parse(new TextDecoder().decode(Buffer.concat(chunks, size)))
}
