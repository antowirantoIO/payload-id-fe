'use client'

import { useTranslations } from 'next-intl'
import { useId, useState } from 'react'
import { WorkspaceHeader } from '@/components/shared/dashboard/workspace-header'
import { RecordCard } from '@/components/shared/record-layout'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Link } from '@/i18n/navigation'
import { useProviderLocal } from '../hooks/use-provider-local'
import type { Provider } from '../lib/model'

export function ProviderCredentials({
  provider,
  permissions,
}: {
  provider: Provider
  permissions: string[]
}) {
  const t = useTranslations('providers')
  const local = useProviderLocal()
  const id = useId()
  const [name, setName] = useState('')
  const [removal, setRemoval] = useState('')
  const [feedback, setFeedback] = useState<{ key: string; error?: boolean }>()
  const view = permissions.includes('provider_credential.view')
  const add = !provider.deleted_at && permissions.includes('provider_credential.create')
  const remove = !provider.deleted_at && permissions.includes('provider_credential.delete')
  if (!view && !add) return null
  function change(key: string, removing: boolean) {
    if (local.credential(provider.id, key, removing)) {
      setFeedback({ key: 'credentialUpdated' })
      setName('')
      setRemoval('')
    } else {
      setFeedback({
        key:
          !removing && view && provider.credential_keys.includes(key)
            ? 'duplicateCredential'
            : 'actionUnavailable',
        error: true,
      })
    }
  }
  return (
    <RecordCard title={t('credentialMetadata')} description={t('credentialSafe')}>
      <div className="space-y-4">
        {view && (
          <ul className="divide-y text-sm">
            {provider.credential_keys.map((key) => (
              <li key={key} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="min-w-0 font-mono wrap-anywhere">{key}: ***</span>
                {remove && (
                  <Button
                    size="sm"
                    className="h-auto max-w-full whitespace-normal wrap-anywhere"
                    variant="outline"
                    onClick={() => {
                      setFeedback(undefined)
                      setRemoval(key)
                    }}
                  >
                    {t('removeCredential', { key })}
                  </Button>
                )}
              </li>
            ))}
            {!provider.credential_keys.length && <li>{t('notProvided')}</li>}
          </ul>
        )}
        {add && (
          <form
            className="grid gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              change(name, false)
            }}
          >
            <Label htmlFor={id}>{t('credentialKey')}</Label>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                id={id}
                required
                pattern="[a-zA-Z][a-zA-Z0-9_]{0,63}"
                maxLength={64}
                value={name}
                onChange={(event) => {
                  setName(event.target.value)
                  setFeedback(undefined)
                }}
                className="min-w-32 flex-1"
              />
              <Button type="submit" variant="outline">
                {t('addCredential')}
              </Button>
            </div>
          </form>
        )}
        {feedback && !removal && (
          <p
            role={feedback.error ? 'alert' : 'status'}
            className={
              feedback.error ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'
            }
          >
            {t(feedback.key)}
          </p>
        )}
      </div>
      {removal && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setRemoval('')
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('removeCredential', { key: removal })}</DialogTitle>
              <DialogDescription>{t('removeCredentialDescription')}</DialogDescription>
            </DialogHeader>
            {feedback?.error && (
              <p role="alert" className="text-sm text-destructive">
                {t(feedback.key)}
              </p>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setRemoval('')}>
                {t('cancel')}
              </Button>
              <Button variant="destructive" onClick={() => change(removal, true)}>
                {t('confirm')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </RecordCard>
  )
}

export function ProviderCredentialsPage({ permissions }: { permissions: string[] }) {
  const t = useTranslations('providers')
  const { rows, ready } = useProviderLocal()
  const [id, setId] = useState<string>()
  const options = rows.map((row) => ({
    value: row.id,
    label: `${row.name} · ${row.code}${row.deleted_at ? ` (${t('archived')})` : ''}`,
  }))
  const provider = ready
    ? (rows.find((row) => row.id === id) ?? rows.find((row) => !row.deleted_at) ?? rows[0])
    : undefined
  return (
    <div className="space-y-4">
      <WorkspaceHeader
        title={t('credentialMetadata')}
        description={t('credentialSafe')}
        actions={
          permissions.includes('provider.view') && (
            <Link
              className="text-sm font-medium text-primary hover:underline"
              href="/partners/providers"
            >
              {t('title')}
            </Link>
          )
        }
      />
      <RecordCard title={t('selectProvider')}>
        {provider ? (
          <Select<string>
            value={provider.id}
            items={options}
            onValueChange={(next) => {
              if (next) setId(next)
            }}
          >
            <SelectTrigger className="w-full max-w-md" aria-label={t('title')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <p role="status">{t(ready ? 'noProviders' : 'loading')}</p>
        )}
      </RecordCard>
      {provider && (
        <ProviderCredentials key={provider.id} provider={provider} permissions={permissions} />
      )}
    </div>
  )
}
