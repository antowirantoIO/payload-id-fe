'use client'

import { useTranslations } from 'next-intl'
import { RecordCard } from '@/components/shared/record-layout'
import { SemanticStatus } from '@/components/shared/semantic-status'
import { healthTone, type Provider, statusTone } from '../lib/model'

export function ProviderDetail({ provider }: { provider: Provider }) {
  const t = useTranslations('providers')
  const sections = [
    {
      title: 'details',
      fields: [
        ['code', provider.code],
        ['name', provider.name],
        ['baseUrl', provider.base_url],
        ['sandboxUrl', provider.base_url_sandbox],
        ['currencies', provider.supported_currencies.join(', ')],
      ],
    },
    {
      title: 'record',
      fields: [
        ['createdAt', provider.created_at],
        ['updatedAt', provider.updated_at],
        ['checkedAt', provider.health_checked_at],
      ],
    },
  ]
  return (
    <>
      <RecordCard title={t('availability')}>
        <div className="flex flex-wrap gap-2">
          <SemanticStatus
            label={t(
              provider.status === 'ACTIVE'
                ? 'active'
                : provider.status === 'MAINTENANCE'
                  ? 'maintenance'
                  : 'inactive',
            )}
            tone={statusTone(provider.status)}
          />
          <SemanticStatus
            label={t(
              provider.health_status === 'HEALTHY'
                ? 'healthy'
                : provider.health_status === 'DEGRADED'
                  ? 'degraded'
                  : provider.health_status === 'DOWN'
                    ? 'unavailable'
                    : 'untested',
            )}
            tone={healthTone(provider.health_status)}
          />
        </div>
        {provider.local_check && (
          <p className="mt-3 text-sm text-muted-foreground">
            {t(provider.local_check === 'valid' ? 'localValid' : 'localInvalid')}
          </p>
        )}
      </RecordCard>
      {sections.map((section) => (
        <RecordCard
          key={section.title}
          title={t(section.title)}
          fields={section.fields.map(([key, value]) => [t(String(key)), value || t('notProvided')])}
        />
      ))}
      <RecordCard title={t('channels')}>
        <ul className="space-y-2 text-sm">
          {provider.channels.length ? (
            provider.channels.map((channel) => (
              <li key={channel.id} className="wrap-anywhere">
                {channel.name}{' '}
                <span className="font-mono text-xs text-muted-foreground">{channel.code}</span>
              </li>
            ))
          ) : (
            <li>{t('notProvided')}</li>
          )}
        </ul>
      </RecordCard>
      <RecordCard title={t('activity')}>
        <ul className="space-y-3 text-sm">
          {provider.history.length ? (
            provider.history.toReversed().map((item) => (
              <li key={`${item.at}-${item.message}`}>
                <p>{t(item.message)}</p>
                <time className="text-xs text-muted-foreground">{item.at}</time>
              </li>
            ))
          ) : (
            <li className="text-muted-foreground">{t('emptyActivity')}</li>
          )}
        </ul>
      </RecordCard>
    </>
  )
}
