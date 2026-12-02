import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { importHistory } from '../src/import-history.mjs'

test('history snapshot is byte-verified, excludes credentials, and cannot overwrite a target', async () => {
  const root = await mkdtemp(join(tmpdir(), 'personal-history-test-'))
  try {
    const source = join(root, 'source'), target = join(root, 'target')
    await mkdir(join(source, 'sessions', 'workspace', 'session'), { recursive: true })
    const file = join('sessions', 'workspace', 'session', 'session.v4.jsonl.zstd')
    await writeFile(join(source, file), 'opaque packed fixture')
    await writeFile(join(source, '.credentials.yaml'), 'not copied')
    const result = await importHistory(source, target)
    assert.equal(result.verified, true)
    assert.equal(result.files, 1)
    assert.deepEqual(await readFile(join(source, file)), await readFile(join(target, file)))
    await assert.rejects(readFile(join(target, '.credentials.yaml')), { code: 'ENOENT' })
    await assert.rejects(importHistory(source, target), { code: 'EEXIST' })
    await assert.rejects(importHistory(source, join(source, 'sessions', 'nested')), /inside source/)
  } finally {
    if (!root.startsWith(join(tmpdir(), 'personal-history-test-'))) throw new Error('Unexpected test cleanup path')
    await rm(root, { recursive: true, force: true })
  }
})
