import { expect, it, vi } from 'vitest'
import type { WorkspaceProfile } from '@/lib/auth/workspace'
import { csv, eventLog, previewImport, project, sampleCsv } from './model'
import { reconWorkspace } from './server'

vi.mock('server-only', () => ({}))

const profile: WorkspaceProfile = {
  id: 'demo-operator',
  email: 'operator@example.test',
  name: 'Demo Operator',
  tenant_type: 'PLATFORM',
  tenant_id: '00000000-0000-4000-8000-000000000101',
  merchant_id: undefined,
  roles: [],
  permissions: ['recon.read'],
}
const date = '2026-12-04'

it('auto-maps CSV headers in any order and handles quoted cells, BOM, and CRLF', () => {
  expect(
    previewImport(
      '\uFEFFdate,nominal,reference_id,payment_status\r\n2026-12-04,42.50,"REF,""A""",SUCCESS\r\n',
    ),
  ).toMatchObject({
    mapping: {
      provider_reference_id: 'reference_id',
      amount: 'nominal',
      status: 'payment_status',
      transaction_date: 'date',
    },
    rows: [
      {
        provider_reference_id: 'REF,"A"',
        amount: '42.50',
        status: 'SUCCESS',
        transaction_date: date,
      },
    ],
  })
  expect(previewImport(sampleCsv(date))).toMatchObject({
    rows: expect.arrayContaining([expect.objectContaining({ provider_reference_id: 'DEMO-1' })]),
  })
})

it('rejects malformed CSV, missing columns, duplicates, and unsupported dates or currencies', () => {
  const header = 'reference_id,amount,status,date,currency\n'
  const row = 'DEMO-1,50000,SUCCESS,2026-12-04,IDR'
  expect(previewImport(`${header}"open`)).toEqual({ error: 'invalidFile' })
  expect(previewImport('reference_id,amount\nDEMO-1,50000')).toEqual({ error: 'missingColumns' })
  for (const body of [
    `${row}\n${row}`,
    row.replace('12-04', '02-30'),
    row.replace('IDR', 'USD'),
    row.replace('50000', '=50000'),
  ]) {
    expect(previewImport(header + body)).toEqual({ error: 'invalidRows' })
  }
  expect(
    previewImport(
      header +
        Array.from({ length: 51 }, (_, index) => row.replace('DEMO-1', `REF-${index}`)).join('\n'),
    ),
  ).toEqual({ error: 'tooManyRows' })
})

it('reconciles exact decimal totals and uses the latest scoped import on manual runs', () => {
  const { base, tenant, providers, permissions } = reconWorkspace(profile)
  const latest = base[0]
  expect(latest.batch).toMatchObject({
    total_internal: 9,
    total_provider: 10,
    total_matched: 6,
    total_unmatched: 5,
    total_disputed: 5,
  })
  expect(new Set(latest.items.map((item) => item.match_status))).toEqual(
    new Set(['MATCHED', 'AMOUNT_MISMATCH', 'STATUS_MISMATCH', 'PROVIDER_ONLY', 'INTERNAL_ONLY']),
  )
  const importId = '00000000-0000-4000-8000-000000000201'
  const triggerId = '00000000-0000-4000-8000-000000000202'
  const fields = { provider_id: providers[0].id, at: `${date}T10:00:00Z`, recon_date: date }
  const events = eventLog.parse([
    {
      ...fields,
      id: importId,
      kind: 'import',
      file: 'demo.csv',
      rows: [
        {
          provider_reference_id: 'DEMO-1',
          amount: '50001.25',
          status: 'SUCCESS',
          transaction_date: date,
        },
      ],
    },
    { ...fields, id: triggerId, kind: 'trigger' },
  ])
  const result = project(base, events, tenant, providers, permissions)
  expect(result.get(importId)?.batch).toMatchObject({
    data_source: 'FILE_IMPORT',
    file_name: 'demo.csv',
    amount_provider: '50001.25',
    total_provider: 1,
    total_unmatched: 9,
  })
  expect(result.get(triggerId)?.batch).toMatchObject({
    data_source: 'MANUAL',
    tenant,
    amount_provider: '50001.25',
  })
  expect(result.get(triggerId)?.items[0]).toMatchObject({
    match_status: 'AMOUNT_MISMATCH',
    amount_difference: '1.25',
  })
  expect(project(base, events, tenant, providers, { import: false, trigger: false }).size).toBe(
    base.length,
  )
  expect(project(base, events, tenant, providers.slice(1), permissions).size).toBe(base.length)
})

it('scopes fixtures to the workspace and escapes exported cells', () => {
  const platform = reconWorkspace(profile)
  const reseller = reconWorkspace({ ...profile, tenant_type: 'RESELLER' })
  expect(new Set(platform.base.map(({ batch }) => batch.tenant?.id)).size).toBe(2)
  expect(new Set(reseller.base.map(({ batch }) => batch.tenant?.id))).toEqual(
    new Set([profile.tenant_id]),
  )
  expect(reseller.permissions).toEqual({ import: false, trigger: false })
  expect(reseller.scope).not.toBe(platform.scope)
  expect(csv(['note'], [['=DEMO()'], ['Test "quoted"']])).toBe(
    '"note","demo"\r\n"\'=DEMO()","DEMO"\r\n"Test ""quoted""","DEMO"',
  )
})
