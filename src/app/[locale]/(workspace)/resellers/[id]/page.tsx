import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { z } from 'zod'
import { ResellerDetail } from '@/features/resellers/client'
import { requireResellers } from '@/features/resellers/server'

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; id: string }>
}) {
  const { locale, id } = await params
  const access = await requireResellers(locale)
  if (!z.uuid().safeParse(id).success) notFound()
  return (
    <Suspense>
      <ResellerDetail
        key={id}
        id={id}
        canUpdate={access.update}
        canViewMerchants={access.merchants}
      />
    </Suspense>
  )
}
