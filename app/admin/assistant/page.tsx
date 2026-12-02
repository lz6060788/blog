import { PetEntry } from '@/components/ai/pet-entry'
import { aiServiceUrl } from '@/lib/ai-service'

export const dynamic = 'force-dynamic'

export default function AssistantPage() {
  const configured = aiServiceUrl(process.env.AI_SERVICE_URL)
  return <section className="mx-auto max-w-3xl py-4" aria-label="小栖聊天">
    {configured ? <PetEntry inline /> : <p className="rounded-2xl border border-theme-border p-6">AI 后端尚未连接。请配置 AI_SERVICE_URL 与 AI_AUTH_SECRET。</p>}
  </section>
}
