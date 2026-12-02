/** Query construction is pure so it can be checked against an isolated database. */
export function searchTerms(query: string): string[] {
  const clean = query.trim().normalize('NFKC')
  const segments = new Intl.Segmenter('zh', { granularity: 'word' }).segment(clean)
  const words = Array.from(segments).filter(item => item.isWordLike).map(item => item.segment)
  return Array.from(new Set([clean, ...words])).filter(Boolean).slice(0, 9)
}

const literalPattern = (value: string) => `%${value.replace(/[\\%_]/g, '\\$&')}%`

export function blogSearchQuery(query: string, limit: number) {
  const values: unknown[] = searchTerms(query).map(literalPattern)
  const scores = values.map((_, index) => {
    const parameter = `$${index + 1}`
    const weight = index === 0 ? 4 : 1
    return `(CASE WHEN title ILIKE ${parameter} THEN ${8 * weight} ELSE 0 END + CASE WHEN COALESCE(excerpt, '') ILIKE ${parameter} THEN ${3 * weight} ELSE 0 END + CASE WHEN content ILIKE ${parameter} THEN ${weight} ELSE 0 END)`
  })
  if (!scores.length) throw new Error('Search query is empty')
  values.push(limit)
  return {
    text: `SELECT id, title, excerpt, content, "updatedAt", (${scores.join(' + ')}) AS score
      FROM posts WHERE published = true AND (${scores.join(' + ')}) > 0
      ORDER BY score DESC, "updatedAt" DESC, id ASC LIMIT $${values.length}`,
    values,
  }
}

export function excerptAround(content: string, query: string, length = 320): string {
  const lower = content.toLocaleLowerCase()
  const positions = searchTerms(query).map(term => lower.indexOf(term.toLocaleLowerCase())).filter(pos => pos >= 0)
  const start = positions.length ? Math.max(0, Math.min(...positions) - 60) : 0
  return `${start ? '…' : ''}${content.slice(start, start + length)}${content.length > start + length ? '…' : ''}`
}
