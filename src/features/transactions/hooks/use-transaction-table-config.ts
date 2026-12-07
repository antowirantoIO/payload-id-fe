'use client'

import { useTranslations } from 'next-intl'
import type { FieldConfig } from '@/components/shared/data-table/filters'
import { transactionEnvironments, transactionStatuses } from '../contracts'

export function useTransactionTableConfig() {
  const t = useTranslations('transactions')
  const fields: FieldConfig[] = [
    { id: 'platform_reference_id', label: t('reference'), type: 'text' },
    { id: 'external_id', label: t('external_id'), type: 'text' },
    { id: 'customer_name', label: t('customer_name'), type: 'text' },
    { id: 'customer_email', label: t('customer_email'), type: 'text' },
    {
      id: 'status',
      label: t('status'),
      type: 'enum',
      options: transactionStatuses.map((value) => ({ value, label: t(value) })),
    },
    {
      id: 'transaction_type',
      label: t('type'),
      type: 'enum',
      options: ['PAYIN', 'PAYOUT'].map((value) => ({ value, label: t(value) })),
    },
    {
      id: 'environment',
      label: t('environment'),
      type: 'enum',
      options: transactionEnvironments.map((value) => ({ value, label: value })),
    },
    { id: 'created_at', label: t('created'), type: 'date', includeTime: true },
    { id: 'paid_at', label: t('paid_at'), type: 'date', includeTime: true },
    { id: 'expired_at', label: t('expired_at'), type: 'date', includeTime: true },
    {
      id: 'channel_code',
      label: t('channel'),
      type: 'enum',
      options: ['BCA_VA', 'QRIS', 'BANK_TRANSFER'].map((value) => ({ value, label: value })),
    },
    { id: 'amount', label: t('amount'), type: 'number', exactDecimal: true },
    {
      id: 'settlement_status',
      label: t('settlement'),
      type: 'enum',
      options: ['UNSETTLED', 'SETTLED', 'PARTIAL_SETTLED'].map((value) => ({
        value,
        label: t(value),
      })),
    },
  ]
  return {
    fields,
    quickFields: ['status', 'transaction_type', 'environment', 'channel_code'],
    sortOptions: (['newest', 'oldest', 'amount_desc', 'amount_asc'] as const).map((value) => ({
      value,
      label: t(value),
    })),
  }
}
