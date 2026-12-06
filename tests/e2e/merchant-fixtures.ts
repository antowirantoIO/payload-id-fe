import type { Page } from '@playwright/test'
import type {
  AuditEntry,
  MerchantRecord,
  MerchantWriteInput,
} from '../../src/features/merchants/contracts'
import { makeMerchants, tenants } from '../../src/features/merchants/lib/model'

/** Mock only the merchant BFF contract; sign-in and the workspace shell stay real. */
export async function mockMerchantApi(page: Page, { uuidIds = false } = {}) {
  const demoId = (index: number) => `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`
  const options = tenants.map((name, index) => ({
    id: uuidIds ? demoId(index + 100) : `demo-tenant-${index}`,
    code: `T${index}`,
    name,
    type: 'PLATFORM',
    status: 'ACTIVE',
  }))
  const records = new Map<string, MerchantRecord>(
    makeMerchants().map((merchant, index) => {
      const id = uuidIds ? demoId(index + 1) : merchant.id
      return [
        id,
        {
          ...merchant,
          id,
          tenant: options[index % options.length],
          business_type: 'PT',
          tier: 'BRONZE',
          settlement_mode: 'BANK',
          ip_whitelist: [],
        },
      ]
    }),
  )
  const activity = new Map<string, AuditEntry[]>()
  const csrfToken = 'mock-merchant-csrf'
  await page.route('**/api/iam/csrf', (route) => route.fulfill({ json: { token: csrfToken } }))
  await page.route('**/api/iam/tenants', (route) => route.fulfill({ json: options }))
  await page.route(/\/api\/iam\/merchants(?:[/?]|$)/, async (route) => {
    const request = route.request()
    const [, , , , id, action] = new URL(request.url()).pathname.split('/')
    const method = request.method()
    if (method !== 'GET' && request.headers()['x-csrf-token'] !== csrfToken) {
      return route.fulfill({ status: 403, json: { code: 'CSRF_INVALID' } })
    }
    if (!id && method === 'GET') {
      return route.fulfill({
        json: {
          items: [...records.values()],
          pagination: {
            current_page: 1,
            per_page: 100,
            total_items: records.size,
            total_pages: 1,
            has_next: false,
            has_prev: false,
          },
        },
      })
    }
    if (!id && method === 'POST') {
      const payload: MerchantWriteInput = request.postDataJSON()
      const record: MerchantRecord = {
        id: 'e2e-created-merchant',
        tenant: options.find((option) => option.id === payload.tenant_id) ?? options[0],
        code: payload.code ?? '',
        name: payload.name,
        business_type: 'PT',
        business_category: payload.business_category,
        status: 'DRAFT',
        tier: 'BRONZE',
        city: payload.city,
        settlement_mode: 'BANK',
        settlement_schedule: 'H+1',
        is_sandbox: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
      records.set(record.id, record)
      return route.fulfill({ status: 201, json: { data: record } })
    }
    const record = records.get(id)
    if (!record) return route.fulfill({ status: 404, json: { code: 'NOT_FOUND' } })
    if (method === 'GET')
      return route.fulfill({ json: action === 'activity' ? (activity.get(id) ?? []) : record })
    if (method === 'PUT') {
      const payload: MerchantWriteInput = request.postDataJSON()
      const next = {
        ...record,
        name: payload.name,
        city: payload.city,
        business_category: payload.business_category,
      }
      records.set(id, next)
      return route.fulfill({ json: { data: next } })
    }
    if (method === 'PATCH' && action === 'status') {
      const payload: { status: MerchantRecord['status']; reason: string } = request.postDataJSON()
      records.set(id, { ...record, status: payload.status })
      const entries = activity.get(id) ?? []
      activity.set(id, [
        {
          id: `activity-${entries.length + 1}`,
          action: payload.reason,
          entity_id: id,
          entity_type: 'merchant',
          service: 'iam',
          created_at: new Date().toISOString(),
        },
        ...entries,
      ])
      return route.fulfill({ json: {} })
    }
    return route.fulfill({ status: 405, json: {} })
  })
  return [...records.values()]
}
