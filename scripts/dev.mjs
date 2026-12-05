import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const localCert = fileURLToPath(
  new URL('../../pg-agregator-payloads/infra/certs/traefik-local/localhost.pem', import.meta.url),
)
const env = { ...process.env }
if (env.NODE_TLS_REJECT_UNAUTHORIZED === '0') delete env.NODE_TLS_REJECT_UNAUTHORIZED
if (!env.NODE_EXTRA_CA_CERTS && existsSync(localCert)) env.NODE_EXTRA_CA_CERTS = localCert

const next = fileURLToPath(import.meta.resolve('next/dist/bin/next'))
const child = spawn(process.execPath, [next, 'dev', ...process.argv.slice(2)], {
  env,
  stdio: 'inherit',
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal))
}
child.on('error', (error) => {
  console.error(error.message)
  process.exitCode = 1
})
child.on('exit', (code, signal) => {
  process.exitCode = code ?? (signal === 'SIGINT' ? 130 : signal === 'SIGTERM' ? 143 : 1)
})
