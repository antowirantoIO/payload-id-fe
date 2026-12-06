export const settlementStatuses = [
  'PENDING_APPROVAL',
  'PENDING',
  'APPROVED',
  'PROCESSING',
  'COMPLETED',
  'FAILED',
  'CANCELLED',
] as const
export const settlementModes = ['BANK', 'WALLET'] as const
export const settlementActions = ['approve', 'reject', 'retry', 'cancel'] as const

export type SettlementStatus = (typeof settlementStatuses)[number]
export type SettlementMode = (typeof settlementModes)[number]
export type SettlementAction = (typeof settlementActions)[number]
export const demoActions = [...settlementActions, 'completeDemo', 'failDemo'] as const
export type DemoAction = (typeof demoActions)[number]
type Party = { id: string; code: string; name: string }
export type Settlement = {
  id: string
  tenant: (Party & { type: string; status: string }) | null
  merchant: Party | null
  settlement_reference: string
  settlement_mode: SettlementMode
  status: SettlementStatus
  total_transactions: number
  gross_amount: string
  total_fee: string
  net_amount: string
  settlement_fee: string
  final_amount: string
  currency: string
  schedule_date: string
  cut_off_date: string
  created_at: string
  updated_at: string
  processed_at?: string
  completed_at?: string
  failed_at?: string
  failure_reason?: string
  approved_at?: string
  approved_by?: { id: string; name: string; email: string }
}

export type SettlementItem = {
  id: string
  settlement_id: string
  transaction_id: string
  transaction_amount: string
  fee_amount: string
  net_amount: string
  created_at: string
}

export type SettlementRecord = { settlement: Settlement; items: SettlementItem[] }
export type SettlementPermissions = { approve: boolean; trigger: boolean }
