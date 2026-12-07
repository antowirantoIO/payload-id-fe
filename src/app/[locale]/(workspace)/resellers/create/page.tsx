import { ResellerEditor } from '@/features/resellers/client'
import { requireResellers } from '@/features/resellers/server'

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  await requireResellers((await params).locale, 'create')
  return <ResellerEditor />
}
