'use client'

import { useTranslations } from 'next-intl'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { TableWorkspace } from '@/components/shared/data-table/table-workspace'
import { DateField } from '@/components/shared/form/date-field'
import { InputField, SelectField } from '@/components/shared/form/fields'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useRouter } from '@/i18n/navigation'
import { downloadFile } from '@/lib/download'
import { batchHref, fileLimit, previewImport, sampleCsv } from './model'
import { useBatches } from './provider'

export function RunDialog({ kind, onClose }: { kind: 'trigger' | 'import'; onClose: () => void }) {
  const t = useTranslations('reconBatches')
  const { providers, run } = useBatches()
  const router = useRouter()
  const selection = useRef(0)
  const [provider, setProvider] = useState(providers[0]?.id ?? '')
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [file, setFile] = useState<{
    name: string
    preview: Extract<ReturnType<typeof previewImport>, { rows: unknown }>
  }>()
  const [error, setError] = useState<
    ReturnType<typeof previewImport>['error'] | 'fileSize' | 'run'
  >()
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t(kind)}</DialogTitle>
          <DialogDescription>
            {t(kind === 'import' ? 'importHelp' : 'triggerHelp')}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            const input = { provider_id: provider, recon_date: date }
            const id =
              kind === 'trigger'
                ? run({ ...input, kind })
                : file
                  ? run({ ...input, kind, file: file.name, rows: file.preview.rows })
                  : null
            if (!id) {
              setError('run')
              return
            }
            toast.success(t('saved'))
            onClose()
            router.push(batchHref(id))
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              label={t('provider')}
              required
              value={provider || null}
              onChange={setProvider}
              options={providers.map(({ id, name }) => ({ value: id, label: name }))}
            />
            <DateField label={t('date')} value={date} onChange={setDate} />
          </div>
          {kind === 'import' && (
            <div className="space-y-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  downloadFile(
                    sampleCsv(date || new Date().toISOString().slice(0, 10)),
                    'recon-provider-demo.csv',
                  )
                }
              >
                {t('sample')}
              </Button>
              <InputField
                label={t('file')}
                type="file"
                accept=".csv,text/csv"
                onChange={async (e) => {
                  const selected = e.target.files?.[0]
                  const request = ++selection.current
                  setFile(undefined)
                  setError(undefined)
                  if (!selected) return
                  if (selected.size > fileLimit) {
                    setError('fileSize')
                    return
                  }
                  try {
                    const preview = previewImport(await selected.text())
                    if (request !== selection.current) return
                    if (preview.error) setError(preview.error)
                    else setFile({ name: selected.name, preview })
                  } catch {
                    if (request === selection.current) setError('invalidFile')
                  }
                }}
              />
              {file && (
                <div className="space-y-2 text-sm">
                  <p className="font-medium">
                    {t('preview')} · {t('rowsRead', { count: file.preview.rows.length })}
                  </p>
                  <p className="wrap-anywhere text-muted-foreground">
                    {t('mapping')}:{' '}
                    {Object.entries(file.preview.mapping)
                      .map(([key, value]) => `${value} → ${key}`)
                      .join(' · ')}
                  </p>
                  <TableWorkspace
                    label={t('preview')}
                    summaryBand={false}
                    showPagination={false}
                    data={file.preview.rows.slice(0, 4)}
                    columns={Object.keys(file.preview.mapping).map((key) => ({
                      accessorKey: key,
                      header: key,
                      enableSorting: false,
                    }))}
                  />
                </div>
              )}
            </div>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {t(`errors.${error}`)}
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" type="button" onClick={onClose}>
              {t('cancel')}
            </Button>
            <Button type="submit" disabled={!date || !provider || (kind === 'import' && !file)}>
              {t(kind)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
