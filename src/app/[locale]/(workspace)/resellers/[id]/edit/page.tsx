import { notFound } from 'next/navigation'
import { z } from 'zod'
import { ResellerEditor } from '@/features/resellers/client'
import { requireResellers } from '@/features/resellers/server'

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; id: string }>
}) {
  const { locale, id } = await params
  await requireResellers(locale, 'update')
  if (!z.uuid().safeParse(id).success) notFound()
  return <ResellerEditor id={id} />
}
