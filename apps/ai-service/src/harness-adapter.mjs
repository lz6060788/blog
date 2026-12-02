import { randomUUID } from 'node:crypto'
import { publicMessage } from './messages.mjs'

export function visibleMessages(snapshot) {
  return snapshot.events.flatMap(event => {
    const message = publicMessage(event)
    return message ? [{ ...message, text: message.text.slice(0, 60000) }] : []
  }).slice(-60)
}

/** Versioned public Harness services; no provider SDK, model name or API key here. */
export function createHarnessAdapter(ctx, cwd) {
  return {
    async models() {
      const catalog = await ctx.sessionController.modelCatalog()
      return { default: catalog.default, groups: catalog.groups, failures: catalog.failures.map(({ id, name }) => ({ id, name })) }
    },
    create: ({ agentPreset } = {}) => ctx.sessionController.create({ cwd, ...(agentPreset ? { agentPreset } : {}) }),
    selectModel: (sessionId, selection) => ctx.sessionController.selectModel({ sessionId, ...selection }),
    read: async sessionId => visibleMessages(await ctx.sessionQuery.readSession(sessionId)),
    cancel: sessionId => ctx.sessionController.cancel({ sessionId }),
    async prompt(sessionId, text, emit, signal) {
      let failed = false
      const disposeError = ctx.on('agent/error', ({ agent }) => { if (agent?.id === sessionId) failed = true })
      const dispose = ctx.on('agent/assistant-stream', ({ agent, frame }) => {
        if (agent.id !== sessionId) return
        if (frame.type === 'chunk' && frame.chunk.type === 'text-delta') emit('delta', { text: frame.chunk.text })
      })
      const stop = () => { Promise.resolve(ctx.sessionController.cancel({ sessionId })).catch(() => {}) }
      signal.addEventListener('abort', stop, { once: true })
      try {
        signal.throwIfAborted()
        await ctx.sessionController.prompt({ sessionId, requestId: randomUUID(), mode: 'queue', clientTimeZone: 'Asia/Shanghai', content: [{ type: 'text', text }] }, signal)
        const agent = ctx.agents.get(sessionId)
        if (!agent) throw new Error('Session not available')
        await agent.whenIdle()
        signal.throwIfAborted()
        if (failed) throw new Error('Harness turn failed')
        return visibleMessages(await ctx.sessionQuery.readSession(sessionId))
      } finally { dispose(); disposeError(); signal.removeEventListener('abort', stop) }
    },
    async finance(action, args, signal) {
      const finance = ctx.get('earnings')
      if (!finance || typeof finance[action] !== 'function') throw new Error('Finance plugin unavailable')
      return finance[action](args, signal)
    },
  }
}
