import type { StatusTone } from '@/components/shared/semantic-status'

export const payoutStatusTone: Record<string, StatusTone> = {
  SUCCESS: 'success',
  SETTLED: 'success',
  FAILED: 'danger',
  PENDING_APPROVAL: 'warning',
  PENDING: 'warning',
  PROCESSING: 'info',
  CREATED: 'neutral',
}
