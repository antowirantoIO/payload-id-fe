export async function fetchCsrf() {
  const response = await fetch('/api/iam/csrf', { credentials: 'same-origin', cache: 'no-store' })
  const body = await response.json().catch(() => null)
  return {
    status: response.status,
    code: typeof body?.code === 'string' ? body.code : undefined,
    token: response.ok && typeof body?.token === 'string' ? body.token : undefined,
  }
}
