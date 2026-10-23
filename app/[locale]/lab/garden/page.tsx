import type { Metadata } from 'next'
import { getAuthor } from '@/server/db/queries/settings'
import { getPublishedPosts } from '@/server/db/queries/posts'
import { Garden } from '@/components/public/garden/garden'

export const revalidate = 300

export const metadata: Metadata = {
  title: 'Digital Garden · A homepage experiment',
  robots: { index: false, follow: false },
}

export default async function GardenPage({ params }: { params: { locale: string } }) {
  const [author, posts] = await Promise.all([getAuthor(), getPublishedPosts()])
  // Only the public fields used by the garden cross the client boundary.
  const seeds = posts
    .slice(0, 12)
    .map(({ id, title, category, tags }) => ({ id, title, category, tags }))
  return (
    <Garden
      author={{ name: author.name, location: author.location, github: author.social.github }}
      seeds={seeds}
      locale={params.locale}
    />
  )
}
