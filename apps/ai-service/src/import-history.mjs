import { mkdir, readdir, readFile, realpath, writeFile, stat } from 'node:fs/promises'
import { join, relative, resolve, isAbsolute, dirname, basename } from 'node:path'
import { createHash } from 'node:crypto'

const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const inside = (parent, child) => {
  const path = relative(parent, child)
  return !path || (!isAbsolute(path) && path.split(/[\\/]/)[0] !== '..')
}
async function futureRealpath(path) {
  try { return await realpath(path) }
  catch (error) { if (error.code !== 'ENOENT') throw error; return join(await futureRealpath(dirname(path)), basename(path)) }
}

/** Copy packed logs into a fresh home. Never merge, overwrite, or modify the source. */
export async function importHistory(sourceHome, targetHome) {
  const sourceRoot = await realpath(sourceHome)
  const source = await realpath(join(sourceRoot, 'sessions'))
  const targetRoot = await futureRealpath(resolve(targetHome))
  const target = join(targetRoot, 'sessions')
  if (inside(sourceRoot, targetRoot) || inside(source, targetRoot)) throw new Error('Destination cannot be inside source sessions')
  await mkdir(targetRoot, { recursive: true })
  // Exclusive directory creation refuses any pre-existing target session corpus.
  await mkdir(target)
  const manifestPath = join(resolve(targetHome), 'history-import.json')
  const manifest = { verified: false, source, importedAt: new Date().toISOString(), files: [] }
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2), { flag: 'wx', mode: 0o600 })
  async function walk(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) throw new Error('Symlinks are not accepted in the source session corpus')
      const full = join(directory, entry.name)
      if (entry.isDirectory()) { await walk(full); continue }
      if (!entry.isFile() || entry.name !== 'session.v4.jsonl.zstd') continue
      const before = await stat(full)
      if (before.size > 256 * 1024 * 1024) throw new Error('A session exceeds the import size limit')
      const bytes = await readFile(full)
      const again = await readFile(full)
      const after = await stat(full)
      const checksum = digest(bytes)
      if (before.size !== after.size || before.mtimeMs !== after.mtimeMs || checksum !== digest(again)) throw new Error('Source changed during import; close the source app and import into a new home')
      const destination = join(target, relative(source, full))
      await mkdir(join(destination, '..'), { recursive: true })
      await writeFile(destination, bytes, { flag: 'wx', mode: 0o600 })
      if (digest(await readFile(destination)) !== checksum) throw new Error('Copied history checksum mismatch')
      manifest.files.push({ path: relative(source, full), bytes: bytes.length, sha256: checksum })
    }
  }
  await walk(source)
  if (!manifest.files.length) throw new Error('No DSH 0.2.1 packed session logs found')
  manifest.verified = true
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2), { mode: 0o600 })
  return { verified: true, files: manifest.files.length, manifestPath }
}
