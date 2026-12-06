import { describe, expect, it } from 'vitest'
import { applyTableFilter } from '@/components/shared/data-table/lib/apply-filter'
import type { WorkspaceProfile } from '@/lib/auth/workspace'
import { mutationSchema, walletSchema } from './contracts'
import { demoWalletHistory, demoWallets, findDemoWallet } from './fixtures'
import {
  canManageWallets,
  compareWalletBalances,
  searchWallets,
  sumWalletBalances,
  walletMoney,
  walletStatementCsv,
} from './model'
import { applyWalletEvent, projectWallets, sandboxBalance, type WalletEvent } from './operations'

const profile: WorkspaceProfile = {
  id: 'demo-user',
  email: 'test@example.com',
  name: 'Demo user',
  tenant_id: '00000000-0000-4000-8000-000000000101',
  merchant_id: undefined,
  tenant_type: 'PLATFORM',
  roles: [{ code: 'SUPER_ADMIN' }],
  permissions: ['wallet.read'],
}

describe('demo wallets', () => {
  it('keeps platform, tenant and merchant fixtures scoped for list and detail', () => {
    const rows = demoWallets(profile)
    expect(rows).toHaveLength(28)
    expect(new Set(rows.map((row) => row.tenant?.id)).size).toBe(2)
    expect(findDemoWallet(profile, rows[0].merchant?.id ?? '')).toEqual(rows[0])

    const reseller = { ...profile, tenant_type: 'RESELLER', roles: [] }
    const otherReseller = { ...reseller, tenant_id: '00000000-0000-4000-8000-000000000102' }
    const resellerRows = demoWallets(reseller)
    expect(resellerRows.every((row) => row.tenant?.id === reseller.tenant_id)).toBe(true)
    expect(findDemoWallet(otherReseller, resellerRows[0].merchant?.id ?? '')).toBeUndefined()
    expect(findDemoWallet(reseller, rows[0].merchant?.id ?? '')).toBeUndefined()

    const merchant = { ...reseller, merchant_id: resellerRows[0].merchant?.id }
    expect(demoWallets(merchant)).toEqual([resellerRows[0]])
    expect(findDemoWallet(merchant, resellerRows[1].merchant?.id ?? '')).toBeUndefined()
  })

  it('uses the Accounting shapes and reconciles activity with wallet balances', () => {
    for (const row of demoWallets(profile)) {
      expect(walletSchema.safeParse(row).success).toBe(true)
      expect(sumWalletBalances([row.available_balance, row.hold_balance])).toBe(row.balance)
      const history = demoWalletHistory(row)
      if (row.status === 'CLOSED') {
        expect(history).toEqual([])
        continue
      }
      expect(history).toHaveLength(3)
      expect(
        history.every(
          (entry) => mutationSchema.safeParse(entry).success && entry.wallet_id === row.id,
        ),
      ).toBe(true)
      expect(history[0]).toMatchObject({
        created_at: row.last_mutation_at,
        balance_after: row.balance,
        hold_after: row.hold_balance,
      })
      expect(history[1]).toMatchObject({
        direction: 'HOLD',
        balance_after: history[0].balance_before,
        hold_after: history[0].hold_before,
      })
    }
  })

  it('combines search and the shared status filter', () => {
    const rows = searchWallets(demoWallets(profile), ' DEMO-001, dEmO-005 ')
    expect(rows).toHaveLength(2)
    const filtered = applyTableFilter(rows, {
      combinator: 'and',
      conditions: [{ id: 'quick-status', field: 'status', operator: 'in', value: ['FROZEN'] }],
    })
    expect(filtered.map((row) => row.merchant?.code)).toEqual(['DEMO-005'])
  })

  it('keeps decimal precision in display, sorting, and totals', () => {
    expect(walletMoney('en', 'IDR', '9007199254740993.0100')).toBe('IDR 9,007,199,254,740,993.0100')
    expect(walletMoney('id', 'IDR', '-1000.0100')).toBe('IDR −1.000,0100')
    expect(compareWalletBalances('9007199254740993.01', '9007199254740993.02')).toBe(-1)
    expect(compareWalletBalances('-0.010', '-0.01')).toBe(0)
    expect(sumWalletBalances(['9007199254740993.0100', '0.009', '-0.020'])).toBe(
      '9007199254740992.9990',
    )
  })
})

describe('local wallet operations', () => {
  const [wallet, otherWallet] = demoWallets(profile)
  const event = (
    action: WalletEvent['action'],
    amount?: string,
    reason = 'Month-end adjustment',
  ): WalletEvent => ({
    id: crypto.randomUUID(),
    walletId: wallet.id,
    action,
    amount,
    reason,
    createdAt: '2026-12-06T08:00:00Z',
  })

  it('keeps merchant and read-only profiles out of management', () => {
    expect(canManageWallets(profile)).toBe(true)
    expect(canManageWallets({ ...profile, roles: [] })).toBe(false)
    expect(canManageWallets({ ...profile, roles: [], permissions: ['wallet.admin'] })).toBe(false)
    const reseller = {
      ...profile,
      roles: [],
      tenant_type: 'RESELLER',
      permissions: ['wallet.read', 'wallet.admin'],
    }
    expect(canManageWallets(reseller)).toBe(true)
    expect(canManageWallets({ ...reseller, merchant_id: wallet.merchant?.id })).toBe(false)
  })

  it('preserves held balance, validates amounts and uses exact decimal arithmetic', () => {
    expect(applyWalletEvent(wallet, event('debit', '6825000.01'))).toEqual({
      error: 'insufficient',
    })
    expect(applyWalletEvent(wallet, event('credit', '0'))).toEqual({ error: 'invalidAmount' })
    expect(applyWalletEvent(wallet, event('credit', '0.001'))).toEqual({ error: 'invalidAmount' })
    expect(applyWalletEvent(wallet, event('credit', '1.00', ' '))).toEqual({
      error: 'invalidReason',
    })
    expect(applyWalletEvent(wallet, event('debit', wallet.available_balance)).wallet).toMatchObject(
      {
        balance: wallet.hold_balance,
        available_balance: '0.00',
        hold_balance: wallet.hold_balance,
      },
    )
    expect(applyWalletEvent(wallet, event('credit', '9007199254740993.01')).wallet).toMatchObject({
      balance: '9007199262090993.01',
      hold_balance: wallet.hold_balance,
    })
  })

  it('replays valid scoped actions and keeps prior history through a sandbox reset', () => {
    const freeze = event('freeze')
    const credit = event('credit', '0.05', '=1+1')
    const result = projectWallets(
      [wallet, otherWallet],
      [
        freeze,
        event('debit', '1.00'),
        event('unfreeze'),
        credit,
        credit,
        { ...credit, walletId: 'outside' },
        event('reset'),
      ],
    )
    expect(result.wallets).toMatchObject([
      { balance: sandboxBalance, hold_balance: '0.00', status: 'ACTIVE' },
      otherWallet,
    ])
    const history = result.history.get(wallet.id) ?? []
    expect(history.map((entry) => entry.mutation_type)).toEqual([
      'SANDBOX_RESET',
      'ADJUSTMENT_CREDIT',
      'WALLET_UNFROZEN',
      'WALLET_FROZEN',
    ])
    expect(history[0]).toMatchObject({
      balance_before: '7350000.05',
      balance_after: sandboxBalance,
      hold_before: wallet.hold_balance,
    })
    expect(history[3]).toMatchObject({ status_before: 'ACTIVE', status_after: 'FROZEN' })
    expect(walletStatementCsv(wallet, history)).toContain('"\'=1+1"')
    expect(applyWalletEvent({ ...wallet, status: 'CLOSED' }, freeze)).toEqual({
      error: 'unavailable',
    })
  })
})
