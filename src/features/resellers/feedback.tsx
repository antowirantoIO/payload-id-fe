'use client'

import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { ResellerError } from './api'

export function LoadState({ error, onRetry }: { error?: Error | null; onRetry: () => void }) {
  const t = useTranslations('resellers')
  if (!error)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {t('loading')}
      </p>
    )
  const unavailable = error instanceof ResellerError && error.status === 404
  return (
    <div role="alert" className="space-y-3 text-sm">
      <p>{t(unavailable ? 'notFound' : 'loadError')}</p>
      {!unavailable && (
        <Button type="button" variant="outline" onClick={onRetry}>
          {t('retry')}
        </Button>
      )}
    </div>
  )
}

export function WriteError({ error }: { error: Error }) {
  const t = useTranslations('resellers')
  const key =
    error instanceof ResellerError
      ? error.code === 'INVALID_STATUS'
        ? 'statusChanged'
        : error.status === 401 || error.status === 403
          ? 'writeDenied'
          : [400, 409, 422].includes(error.status)
            ? 'rejected'
            : 'saveError'
      : 'saveError'
  return (
    <p role="alert" className="text-sm text-destructive">
      {t(key)}
    </p>
  )
}
