import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { randomUUID } from 'node:crypto'

/** Gateway ownership only; all conversation content remains in Harness persistence. */
export async function openOwnership(path) {
  let rows = []
  try { rows = JSON.parse(await readFile(path, 'utf8')) } catch (error) { if (error.code !== 'ENOENT') throw new Error('Cannot read AI session ownership') }
  if (!Array.isArray(rows) || rows.some(row => typeof row.id !== 'string' || typeof row.owner !== 'string')) throw new Error('Invalid AI session ownership')
  await mkdir(dirname(path), { recursive: true })
  let pending = Promise.resolve()
  const mutate = action => {
    const operation = pending.then(async () => {
      const next = structuredClone(rows)
      action(next)
      const temporary = `${path}.${randomUUID()}.tmp`
      await writeFile(temporary, JSON.stringify(next), { mode: 0o600, flag: 'wx' })
      await rename(temporary, path)
      rows = next
    })
    pending = operation.catch(() => {})
    return operation
  }
  return {
    list: owner => rows.filter(row => row.owner === owner).slice(-100).reverse().map(({ owner: _, ...row }) => row),
    get: (owner, id) => rows.find(row => row.owner === owner && row.id === id),
    add: (owner, id) => mutate(next => { next.push({ owner, id, title: '新对话', createdAt: new Date().toISOString() }) }),
    update: (owner, id, changes) => mutate(next => { const row = next.find(row => row.owner === owner && row.id === id); if (!row) throw new Error('Unknown session'); Object.assign(row, changes) }),
  }
}
