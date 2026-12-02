import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'

test('container startup migrates only when explicitly enabled and stops on migration failure', async () => {
  const root = await mkdtemp(join(tmpdir(), 'blog-startup-'))
  const script = resolve('docker/entrypoint.sh')
  const bash = process.platform === 'win32' ? 'C:/Program Files/Git/bin/bash.exe' : 'bash'
  try {
    await mkdir(join(root, 'bin')); await mkdir(join(root, '.next'))
    await writeFile(join(root, '.next/BUILD_ID'), 'fixture')
    await writeFile(join(root, '.next/.startup-build-complete'), 'fixture')
    await writeFile(join(root, 'bin/node'), '#!/bin/sh\nprintf "%s\\n" "$*" >> "$PWD/calls"\nif [ "$1" = "node_modules/drizzle-kit/bin.cjs" ] && [ "${FAIL_MIGRATION:-0}" = 1 ]; then exit 9; fi\n', { mode: 0o755 })
    for (const [setting, fail, status, expected] of [
      [undefined, false, 0, ['node_modules/next/dist/bin/next start']],
      ['false', false, 0, ['node_modules/next/dist/bin/next start']],
      ['true', false, 0, ['node_modules/drizzle-kit/bin.cjs migrate', 'node_modules/next/dist/bin/next start']],
      ['true', true, 9, ['node_modules/drizzle-kit/bin.cjs migrate']],
      ['yes', false, 1, []],
    ] as const) {
      await writeFile(join(root, 'calls'), '')
      const env: NodeJS.ProcessEnv = { ...process.env, FAIL_MIGRATION: fail ? '1' : '0' }
      delete env.BLOG_RUN_MIGRATIONS
      if (setting !== undefined) env.BLOG_RUN_MIGRATIONS = setting
      const result = spawnSync(bash, ['--noprofile', '--norc', '-c', 'export PATH="$PWD/bin:$PATH"; sh "$1"', '--', script], { cwd: root, env, encoding: 'utf8' })
      if (result.error) throw result.error
      assert.equal(result.status, status, result.stderr)
      const calls = (await readFile(join(root, 'calls'), 'utf8')).trim().split('\n').filter(Boolean)
      assert.deepEqual(calls, expected)
    }
  } finally { await rm(root, { recursive: true, force: true }) }
})
