// Manual integration probe for the pinned DSH runtime. Mount only in an isolated test home.
// Writes tool names/preset identities only; no model calls, messages or credentials.
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import assert from 'node:assert/strict'
export const name = 'blog-scope-probe'
export const inject = ['sessionController', 'agents', 'agentPresets', 'tools']
export function apply(ctx) {
    const timer = setTimeout(async () => {
      const result = { verified: false }
      try {
        const cwd = process.env.AI_WORKSPACE_DIRECTORY
        const blog = await ctx.sessionController.create({ cwd, agentPreset: 'personal-knowledge' })
        const general = await ctx.sessionController.create({ cwd })
        const names = scope => [...ctx.tools.view(scope).visible.keys()].filter(name => /^mcp__(blog|history)__/.test(name)).sort()
        result.blog = { preset: blog.agentPreset, tools: names(ctx.agents.get(blog.sessionId)) }
        result.general = { preset: general.agentPreset, tools: names(ctx.agents.get(general.sessionId)) }
        result.globalTools = names()
        assert.notEqual(general.agentPreset, 'personal-knowledge')
        assert.deepEqual(result.globalTools, [])
        assert.deepEqual(result.general.tools, [])
        assert.deepEqual(result.blog.tools, ['mcp__blog__read_post', 'mcp__blog__search_posts', 'mcp__history__read_chat', 'mcp__history__search_chats'])
        for (const tool of result.blog.tools) assert.equal(ctx.tools.resolveExecution(tool, ctx.agents.get(general.sessionId), true), undefined)
        result.verified = true
      } catch (error) { result.error = error.message }
      await writeFile(join(process.env.DSH_HOME, 'blog-scope-verification.json'), JSON.stringify(result, null, 2))
    }, 5000)
    ctx.effect(() => () => clearTimeout(timer))
}
