import type { Metadata } from 'next'
import { PaperHome } from '@/components/public/paper-home/paper-home'
import { absoluteUrl, languageAlternates, localizedPath, localeToOpenGraph } from '@/lib/seo'
import { locales, type Locale } from '@/locales'

export const revalidate = 300

export function generateMetadata({ params }: { params: { locale: Locale } }): Metadata {
  const messages = locales[params.locale]?.common
  const title = messages?.siteName || 'Irises Blog'
  const description = messages?.siteDescription || 'A personal technical blog'
  const url = absoluteUrl(localizedPath(params.locale, '/'))

  return {
    title: { absolute: title },
    description,
    alternates: {
      canonical: url,
      languages: languageAlternates('/'),
    },
    openGraph: {
      title,
      description,
      url,
      locale: localeToOpenGraph(params.locale),
    },
  }
}

export default function HomePage() {
  return <PaperHome />
}
