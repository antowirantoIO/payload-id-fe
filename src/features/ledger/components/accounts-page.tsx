'use client'

import type { ColumnDef } from '@tanstack/react-table'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { ClientTableWorkspace } from '@/components/shared/data-table/client-table-workspace'
import { WorkspaceListHeader } from '@/components/shared/data-table/workspace-list-header'
import { CheckboxField, InputField, SelectField } from '@/components/shared/form/fields'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Link } from '@/i18n/navigation'
import { accountTypes, type LedgerAccount } from '../contracts'
import { ledgerHref } from '../model'
import { type AccountDraft, canDeleteAccount } from '../operations'
import { useLedger } from './ledger-provider'

function groupAccounts(matches: LedgerAccount[], all: LedgerAccount[], descending: boolean) {
  const ids = new Set(matches.map(({ id }) => id))
  const sorted = all.toSorted((a, b) => (descending ? -1 : 1) * a.code.localeCompare(b.code))
  return sorted
    .filter((account) => !account.parent_code)
    .flatMap((root) => {
      const rootMatches = ids.has(root.id)
      const children = sorted.filter(
        (account) => account.parent_code === root.code && (rootMatches || ids.has(account.id)),
      )
      return rootMatches || children.length ? [root, ...children] : []
    })
}

export function AccountsPage() {
  const t = useTranslations('ledger')
  const table = useTranslations('table')
  const state = useLedger()
  const [editor, setEditor] = useState<true | LedgerAccount | null>(null)
  const [removing, setRemoving] = useState<LedgerAccount | null>(null)
  const columns: ColumnDef<LedgerAccount>[] = [
    {
      accessorKey: 'code',
      header: t('code'),
      enableSorting: false,
      cell: ({ row: { original: account } }) => (
        <span className={account.parent_code ? 'pl-4 font-mono' : 'font-mono font-semibold'}>
          {account.is_header ? (
            account.code
          ) : (
            <Link
              href={`${ledgerHref}?account=${encodeURIComponent(account.code)}`}
              aria-label={t('accountEntries', { code: account.code })}
              className="text-primary hover:underline"
            >
              {account.code}
            </Link>
          )}
        </span>
      ),
    },
    {
      accessorKey: 'name',
      header: t('account'),
      size: 260,
      enableSorting: false,
      cell: ({ row: { original: account } }) => (
        <span className="whitespace-normal">
          {account.name}
          <span className="ml-2 text-xs text-muted-foreground">
            {t(account.is_header ? 'headerAccount' : 'postingAccount')}
          </span>
        </span>
      ),
    },
    {
      accessorKey: 'type',
      header: t('accountType'),
      enableSorting: false,
      cell: ({ row }) => t(`accountTypes.${row.original.type}`),
    },
  ]
  if (state.canWrite)
    columns.push({
      id: 'actions',
      header: t('actions'),
      size: 190,
      cell: ({ row: { original: account } }) =>
        account.is_system ? (
          <span className="text-xs text-muted-foreground">{t('systemAccount')}</span>
        ) : (
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="sm"
              aria-label={`${t('editAccount')} ${account.code}`}
              onClick={() => setEditor(account)}
            >
              {t('editAccount')}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={!canDeleteAccount(account, state.accounts, state.entries)}
              aria-label={`${t('deleteAccount')} ${account.code}`}
              onClick={() => setRemoving(account)}
            >
              {t('deleteAccount')}
            </Button>
          </div>
        ),
    })

  return (
    <div className="min-w-0 space-y-3">
      <WorkspaceListHeader
        title={t('coa')}
        breadcrumb={[{ href: ledgerHref, label: t('title') }, { label: t('coa') }]}
        extraActions={
          <Link href={ledgerHref} className="text-sm text-muted-foreground hover:text-foreground">
            {table('backToList')}
          </Link>
        }
        description={state.canWrite ? t('accountRules') : undefined}
        create={
          state.canWrite
            ? { label: t('addAccount'), disabled: !state.ready, onClick: () => setEditor(true) }
            : undefined
        }
      />
      <ClientTableWorkspace
        label={t('coa')}
        data={state.accounts}
        columns={columns}
        getRowId={(account) => account.id}
        isLoading={!state.ready}
        emptyMessage={t('noAccounts')}
        searchLabel={t('searchAccounts')}
        searchValues={(account) => [`${account.code} ${account.name}`]}
        sortBy="code"
        sortLabels={[`${t('code')} ↓`, `${t('code')} ↑`]}
        fields={[
          { id: 'code', label: t('code'), type: 'text' },
          { id: 'name', label: t('account'), type: 'text' },
          {
            id: 'type',
            label: t('accountType'),
            type: 'enum',
            options: accountTypes.map((value) => ({ value, label: t(`accountTypes.${value}`) })),
          },
        ]}
        quickFields={['type']}
        groupRows={groupAccounts}
      />
      {editor && (
        <AccountEditor
          existing={editor === true ? undefined : editor}
          onClose={() => setEditor(null)}
        />
      )}
      {removing && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setRemoving(null)
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('deleteAccount')}</DialogTitle>
              <DialogDescription>
                {t('confirmDelete', { account: removing.name })}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setRemoving(null)}>
                {t('cancel')}
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  if (state.deleteAccount(removing)) setRemoving(null)
                }}
              >
                {t('deleteAccount')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}

function AccountEditor({ existing, onClose }: { existing?: LedgerAccount; onClose: () => void }) {
  const t = useTranslations('ledger')
  const { accounts, saveAccount } = useLedger()
  const [draft, setDraft] = useState<AccountDraft>(
    existing ?? { code: '', name: '', type: 'ASSET', is_header: false, parent_code: undefined },
  )
  const [error, setError] = useState<string | null>(null)

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t(existing ? 'editAccount' : 'addAccount')}</DialogTitle>
          <DialogDescription>{t(existing ? 'renameOnly' : 'accountRules')}</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            const result = saveAccount(
              { ...draft, code: draft.code.trim().toUpperCase() },
              existing?.id,
            )
            if (result) setError(t(result))
            else onClose()
          }}
        >
          <InputField
            label={t('code')}
            required
            maxLength={20}
            value={draft.code}
            disabled={Boolean(existing)}
            onChange={(event) => setDraft({ ...draft, code: event.target.value })}
          />
          <InputField
            label={t('accountName')}
            required
            maxLength={100}
            value={draft.name}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          />
          <SelectField<AccountDraft['type']>
            label={t('accountType')}
            value={draft.type}
            disabled={Boolean(existing)}
            onChange={(type) => setDraft({ ...draft, type, parent_code: undefined })}
            options={accountTypes.map((value) => ({ value, label: t(`accountTypes.${value}`) }))}
          />
          <CheckboxField
            label={t('headerAccount')}
            checked={draft.is_header}
            disabled={Boolean(existing)}
            onCheckedChange={(checked) =>
              setDraft({ ...draft, is_header: checked, parent_code: undefined })
            }
          />
          {!draft.is_header && (
            <SelectField
              label={t('parentAccount')}
              value={draft.parent_code ?? ''}
              disabled={Boolean(existing)}
              onChange={(value) => setDraft({ ...draft, parent_code: value || undefined })}
              options={[
                { value: '', label: t('noParent') },
                ...accounts
                  .filter((account) => account.is_header && account.type === draft.type)
                  .map(({ code, name }) => ({ value: code, label: `${code} · ${name}` })),
              ]}
            />
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t('cancel')}
            </Button>
            <Button type="submit">{t('save')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
