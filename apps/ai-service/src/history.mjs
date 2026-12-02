import { publicMessage } from './messages.mjs'

/** Single-owner instance, with a deployment-owned exact workspace allowlist. */
export function createHistoryProvider(sessionQuery, allowedWorkspaces) {
  const allowed = new Set(allowedWorkspaces)
  const authorize = header => Boolean(header?.cwd && allowed.has(header.cwd))
  return {
    async search(query, limit, signal) {
      if (!allowed.size) throw new Error('HISTORY_WORKSPACES_REQUIRED')
      const page = await sessionQuery.searchSessions({
        query, limit, sessionFilters: [{ kind: 'cwd', values: [...allowed] }],
        eventFilters: [{ kind: 'type', values: ['user/message', 'assistant/message'] }],
      }, { signal })
      const results = await Promise.all(page.items.filter(item => authorize(item.header)).map(async item => {
        const window = await sessionQuery.readEvent({ sessionId: item.header.id, seq: item.bestMatch.seq, before: 0, after: 0 }, signal)
        if (!authorize(window.session)) return null
        const message = publicMessage(window.target)
        if (!message) return null
        // Build excerpts from public text, never an index's reasoning/context snippet.
        const start = Math.max(0, message.text.toLowerCase().indexOf(query.toLowerCase()) - 100)
        return { sessionId: item.header.id, seq: item.bestMatch.seq, snippet: message.text.slice(start, start + 600), time: item.bestMatch.time, citation: `dsh-session:${item.header.id}#${item.bestMatch.seq}` }
      }))
      return {
        source: 'harness', retrieval: 'full-text', hasMore: Boolean(page.nextCursor),
        results: results.filter(Boolean),
      }
    },
    async read(sessionId, seq, signal, offset = 0, limit = 6000) {
      // Check the header before reading an event, then recheck the read observation.
      const observation = await sessionQuery.observeSession(sessionId, { signal })
      try {
        if (!authorize(observation.header)) return { found: false }
      } finally { observation[Symbol.dispose]() }
      const window = await sessionQuery.readEvent({ sessionId, seq, before: 0, after: 0 }, signal)
      if (!authorize(window.session)) return { found: false }
      const message = publicMessage(window.target)
      if (!message) return { found: false }
      const content = message.text
      return { found: true, source: 'harness', sessionId, seq, role: message.role, content: content.slice(offset, offset + limit), offset, nextOffset: offset + limit < content.length ? offset + limit : null, citation: `dsh-session:${sessionId}#${seq}` }
    },
  }
}
