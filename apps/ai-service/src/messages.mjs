/** Harness stores injected context as user/message too; only human input is public. */
export function publicMessage(event) {
  if (event.type === 'user/message' && event.data?.source?.kind !== 'user') return null
  if (!['user/message', 'assistant/message'].includes(event.type)) return null
  const message = event.type === 'assistant/message' ? event.data.message : event.data
  const content = message?.content
  const text = typeof content === 'string' ? content : (Array.isArray(content) ? content : []).filter(block => block.type === 'text').map(block => block.text).join('\n')
  return text ? { seq: event.seq, role: event.type === 'user/message' ? 'user' : 'assistant', text } : null
}
