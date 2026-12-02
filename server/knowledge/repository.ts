import { pool } from '@/server/db'
import type { PoolClient } from 'pg'
import { blogSearchQuery, excerptAround } from './query'

async function readOnly<T>(read: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect()
  try {
    await client.query('BEGIN READ ONLY')
    await client.query("SET LOCAL statement_timeout = '5000ms'")
    const result = await read(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined)
    throw error
  } finally {
    client.release()
  }
}

export function createBlogKnowledgeRepository(publicOrigin: string) {
  const url = (id: string) => new URL(`/zh/post/${encodeURIComponent(id)}`, publicOrigin).href
  return {
    async search(query: string, limit: number) {
      return readOnly(async client => {
        const result = await client.query(blogSearchQuery(query, limit))
        return {
          retrieval: 'weighted-keyword',
          results: result.rows.map(row => ({
            source: 'blog', id: row.id, title: row.title, url: url(row.id),
            snippet: excerptAround(row.content, query), updatedAt: row.updatedAt,
          })),
        }
      })
    },
    async read(id: string, offset: number, limit: number) {
      return readOnly(async client => {
        const { rows } = await client.query('SELECT id, title, content, "updatedAt" FROM posts WHERE id = $1 AND published = true LIMIT 1', [id])
        const row = rows[0]
        if (!row) return { found: false }
        return {
          found: true, source: 'blog', id: row.id, title: row.title, url: url(row.id), updatedAt: row.updatedAt,
          content: row.content.slice(offset, offset + limit), offset,
          nextOffset: offset + limit < row.content.length ? offset + limit : null,
        }
      })
    },
  }
}
