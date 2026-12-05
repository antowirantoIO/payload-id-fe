import type { ColumnPinningState, SortingState, VisibilityState } from '@tanstack/react-table'

export const payoutDefaultVisibility: VisibilityState = {
  'payout_detail.payout_method': false,
  settlement_status: false,
  failure_code: false,
  environment: false,
}
export const payoutDefaultPinning: ColumnPinningState = {
  left: ['select', 'platform_reference_id'],
  right: [],
}
export const payoutDefaultSorting: SortingState = [{ id: 'created_at', desc: true }]
