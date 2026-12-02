import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { loadModelConfig } from '../src/model-config.mjs'

test('model reuse selects only the configured provider and keeps secrets out of the patch', async () => {
  const root = await mkdtemp(join(tmpdir(), 'personal-model-test-'))
  try {
    await mkdir(join(root, 'profiles', 'desktop'), { recursive: true })
    const profile = join(root, 'profiles', 'desktop', 'cordis.patch.yml')
    const content = JSON.stringify([
      { id: 'agent-default-model', config: { provider: 'test-provider', model: 'test-model' } },
      { insert: [{ id: 'llm-pi-ai', config: { providers: { 'test-provider': { apiKeyEnv: 'TEST_KEY', baseURL: 'https://model.example/v1' }, unrelated: { apiKeyEnv: 'OTHER_KEY' } } } }] },
    ])
    await writeFile(profile, content)
    const credentialText = JSON.stringify({ version: 1, refs: { TEST_KEY: 'fixture-secret', OTHER_KEY: 'unrelated-secret' }, records: { browser: 'not copied' } })
    await writeFile(join(root, '.credentials.yaml'), credentialText)
    const result = await loadModelConfig(root, 'desktop', {})
    assert.deepEqual(result.environment, { TEST_KEY: 'fixture-secret' })
    assert.equal(JSON.stringify(result.patch).includes('fixture-secret'), false)
    assert.equal(JSON.stringify(result.patch).includes('unrelated'), false)
    assert.deepEqual((await loadModelConfig(root, 'desktop', { TEST_KEY: 'override' })).environment, { TEST_KEY: 'override' })
    assert.equal(await readFile(join(root, '.credentials.yaml'), 'utf8'), credentialText)
    await assert.rejects(loadModelConfig(root, '../desktop'), /Invalid/)
    await writeFile(profile, 'key: !!js fixture-secret')
    await assert.rejects(loadModelConfig(root), error => !error.message.includes('fixture-secret') && error.message.includes('Cannot read'))
  } finally {
    if (!root.startsWith(join(tmpdir(), 'personal-model-test-'))) throw new Error('Unexpected cleanup path')
    await rm(root, { recursive: true, force: true })
  }
})
