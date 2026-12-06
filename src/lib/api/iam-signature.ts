import 'server-only'
import { createHash, createHmac, randomUUID } from 'node:crypto'

export function signIamRequest(
  target: string,
  method: string,
  headers: Headers,
  body: string,
  key: Buffer,
  created = Math.floor(Date.now() / 1000),
  nonce = randomUUID(),
) {
  const components = ['@method', '@request-target', 'content-digest']
  const digest = `sha-256=:${createHash('sha256').update(body).digest('base64')}:`
  headers.set('content-digest', digest)
  const lines = [
    `"@method": ${method}`,
    `"@request-target": ${target}`,
    `"content-digest": ${digest}`,
  ]
  for (const field of ['content-type', 'authorization', 'x-idempotency-key']) {
    const value = headers.get(field)
    if (value !== null) {
      components.push(field)
      lines.push(`"${field}": ${value}`)
    }
  }
  const params = `(${components.map((field) => `"${field}"`).join(' ')});created=${created};expires=${created + 60};nonce="${nonce}";keyid="dashboard-iam-v1";alg="hmac-sha256"`
  lines.push(`"@signature-params": ${params}`)
  headers.set('signature-input', `dashboard=${params}`)
  const signature = createHmac('sha256', key).update(lines.join('\n')).digest('base64')
  headers.set('signature', `dashboard=:${signature}:`)
}
