import { metadata } from '@/server/mcp/oauth/config'

export const dynamic = 'force-dynamic'

export function GET() {
  return metadata('resource')
}
