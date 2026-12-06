'use client'

import { Download } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'

export function ExportCsvButton({
  onClick,
  disabled,
  label,
}: {
  onClick: () => void
  disabled?: boolean
  label?: string
}) {
  const t = useTranslations('table')
  return (
    <Button
      type="button"
      variant="positive"
      size="toolbar"
      shape="pill"
      onClick={onClick}
      disabled={disabled}
    >
      <Download aria-hidden="true" />
      {label ?? t('exportCsv')}
    </Button>
  )
}
