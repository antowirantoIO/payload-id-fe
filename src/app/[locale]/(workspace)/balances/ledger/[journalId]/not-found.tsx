import { getTranslations } from 'next-intl/server'
import { RecordPageHeader } from '@/components/shared/record-page-header'
import { ledgerHref } from '@/features/ledger/server'

export default async function NotFound() {
  const [t, table] = await Promise.all([getTranslations('ledger'), getTranslations('table')])
  return (
    <RecordPageHeader
      title={t('missing')}
      list={t('title')}
      href={ledgerHref}
      back={table('backToList')}
    />
  )
}
