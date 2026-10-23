import type { Metadata } from 'next'
import { getSettings } from '@/server/db/queries/settings'
import { Garden } from '@/components/public/garden/garden'
import {
  ICP_REGISTRATION_URL,
  PUBLIC_SECURITY_REGISTRATION_URL,
  normalizePublicSecurityRegistrationUrl,
} from '@/lib/registration'

export const revalidate = 300

export const metadata: Metadata = {
  title: 'Particle Garden · A homepage experiment',
  robots: { index: false, follow: false },
}

export default async function GardenPage({
  params,
}: {
  params: { locale: string }
}) {
  const settings = await getSettings()
  const registrations = [
    { label: settings.icpRegistration.trim(), href: ICP_REGISTRATION_URL },
    {
      label: settings.publicSecurityRegistration.trim(),
      href:
        normalizePublicSecurityRegistrationUrl(
          settings.publicSecurityRegistrationUrl
        ) || PUBLIC_SECURITY_REGISTRATION_URL,
    },
  ].filter(({ label }) => Boolean(label))
  return (
    <Garden
      locale={params.locale}
      copyright={settings.authorName || settings.blogName}
      year={new Date().getFullYear()}
      registrations={registrations}
    />
  )
}
