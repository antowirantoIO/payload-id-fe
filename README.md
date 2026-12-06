# Payloads frontend

Frontend backoffice payment aggregator dengan Next.js App Router, TypeScript, dan workspace platform, reseller, serta merchant.

## Menjalankan

```sh
pnpm install
cp .env.local.example .env.local # Untuk setup baru; jangan timpa file yang sudah ada.
# Isi AUTH_SECRET.
# openssl rand -base64 32
```

Konfigurasi server yang diperlukan:

```dotenv
AUTH_SECRET=
AUTH_URL=http://localhost:3000
IAM_API_URL=https://localhost/iam
DASHBOARD_IAM_SIGNING_KEY=
PAYMENT_API_URL=https://localhost/payment
```

Untuk backend lokal di repo saudara `../pg-agregator-payloads`, jalankan `make dev` dari repo backend. Target ini menyiapkan sertifikat localhost sebelum menyalakan Traefik. Setelah Traefik berjalan, mulai frontend dari repo ini:

```sh
pnpm dev
```

Buka http://localhost:3000. `pnpm dev` otomatis memakai sertifikat dari repo backend saudara jika tersedia. Kalau lokasi repo berbeda, atur `NODE_EXTRA_CA_CERTS` ke path sertifikat di shell sebelum menjalankan `pnpm dev`, bukan di `.env.local`. Gunakan hanya sertifikat lokal yang kamu buat sendiri; jangan menonaktifkan verifikasi TLS.

## Arsitektur

- `src/app/[locale]`: locale boundary, login publik, dan redirect awal.
- `src/app/[locale]/(workspace)`: halaman authenticated dengan satu persistent layout. Route group tidak mengubah URL produk.
- `src/components/layout/workspace-shell.tsx`: sidebar, topbar, dan satu main landmark; hanya mengurus presentasi/interaksi, bukan otorisasi.
- `src/lib/auth/access.ts`: guard server eksplisit untuk session, profile, capability, serta feature landing. **Layout bukan satu-satunya pengaman:** setiap protected page tetap memanggil guard dan setiap endpoint memeriksa aksesnya sendiri.
- `src/lib/workspace`: metadata produk, URL capability, serta selector navigasi/title yang netral terhadap environment. Icon mapping tetap di komponen layout. Permission policy tetap di `src/lib/auth/workspace.ts`.
- `src/features`: konten, hook, query, dan aturan domain. Account memiliki profil/dashboard; auth memiliki login/logout; transactions dan merchants memiliki workspace domain.
- `src/components/shared`: komposisi reusable seperti `TableWorkspace`, headers, filters, dan pending integration content. `src/components/ui` berisi primitive UI.
- `src/messages/compose.ts`: satu komposisi messages untuk runtime dan test parity; mendukung `en` dan `id`. Kontrol tabel umum memakai namespace `table`, bukan namespace transaksi.

### Menambah halaman

1. Buat route eksplisit di `(workspace)`, bukan generic dispatcher berdasarkan service/module.
2. Untuk halaman capability, panggil `await requireCapability(locale, 'service/capability')` pada server page, lalu render komponen fitur. Halaman yang hanya butuh session memanggil `requireSession`.
3. Untuk integrasi belum tersedia, render `IntegrationPending` dengan metadata hasil guard; jangan menyisipkan shell atau auth ke komponen konten.
4. Daftarkan metadata/URL dan policy seperlunya di `lib/workspace` dan `lib/auth/workspace`; visibility sidebar tidak menggantikan otorisasi URL langsung.
5. Gunakan public entry point fitur, komponen existing, dan messages kedua locale. Tambahkan coverage route/policy.

Alias lama `/modules/...` dan `/features/...`, termasuk prefix locale, tetap diarahkan ke URL produk.

## Autentikasi dan state

NextAuth Credentials memanggil IAM login. Backend token tetap dalam encrypted HTTP-only cookie dan tidak dikirim dalam session JSON browser. Session/profile server dideduplikasi hanya per request. Backend expiry tetap enforced; tidak ada refresh-token contract. Challenge 2FA ditolak sampai UI challenge tersedia. Logout dashboard mencabut sesi IAM saat ini sebelum menghapus cookie. NextAuth v5 masih dipin ke beta.30 dan perlu evaluasi sebelum produksi.

### Proteksi request dashboard ke IAM

1. Buat key khusus dengan `openssl rand -hex 32`. Simpan nilai yang sama sebagai `DASHBOARD_IAM_SIGNING_KEY` di `.env.local` frontend dan `.env` repo backend (atau secret manager masing-masing). Jangan gunakan prefix `NEXT_PUBLIC_`, `AUTH_SECRET`, atau JWT signing key sebagai pengganti. Set `AUTH_URL` ke origin HTTPS dashboard yang benar di production.
2. Roll out IAM dan gateway bersama frontend. Traefik hanya merutekan `/iam/api/v1/dashboard/…` untuk IAM dashboard dan menghapus `/iam`; IAM memverifikasi target `/api/v1/dashboard/…` termasuk query asli. Jangan publikasikan rute IAM lama di gateway dashboard atau mengubah path/query setelah ditandatangani. Klien internal yang memakai rute lama harus login ulang ke rute internal; token dashboard tidak berlaku di rute HTTP lama, dan sebaliknya. Sesi/JWT sebelum migrasi perlu login ulang.
3. Browser mengambil token CSRF dari `GET /api/iam/csrf` dan mengirimkannya sebagai `X-CSRF-Token` pada mutasi Merchant dan logout. BFF memeriksa origin dan ikatan token ke sesi. Auth.js tetap menangani CSRF untuk login. IAM memverifikasi HMAC berdasarkan RFC 9421 dan `Content-Digest` RFC 9530, serta klaim nonce atomik di satu Redis bersama. Signature berlaku 60 detik; sinkronkan jam host. Gunakan Redis `noeviction` dan pantau kapasitas; jangan gunakan ulang key yang sama setelah kehilangan data nonce tanpa menunggu signature lama kedaluwarsa. Tidak ada fallback unsigned pada rute dashboard. Putar key dengan rollout terkoordinasi karena profil saat ini hanya menerima satu key.
4. IAM mengambil `sid` dari JWT tervalidasi dan memeriksa sesi aktif pada HTTP IAM dan RPC validasi token IAM. Logout-all dan force logout menghapus sesi pengguna. Jaminan ini tidak memperluas signing/revocation ke layanan yang masih memvalidasi JWT sendiri, seperti Payment. Wallet dan Ledger tetap mock; tidak ada write Accounting baru.

React Query memiliki server-data/cache; satu QueryClient per mounted provider, bukan singleton antaruser. Login dan logout menghapus cache. Sidebar/topbar menerima safe profile dari query yang sama. Zustand hanya untuk UI, tidak menyimpan token atau API records.

Data merchant dimuat dari IAM melalui BFF. Filter, pilihan kolom, density, dan seleksi tabel adalah state UI, bukan data backend. `/payments/transactions` adalah acuan UI halaman daftar; lihat [standar UI](docs/ui-baseline.md).

## Status integrasi

| Area                  | Status                                                                                |
| --------------------- | ------------------------------------------------------------------------------------- |
| Login dan profile     | IAM nyata melalui server/BFF                                                          |
| Operational dashboard | Payment API nyata: platform alerts atau reseller/merchant summary                     |
| Transactions          | Mock DTO, filtering, table views, detail, dan CSV; callback/resync belum terintegrasi |
| Merchants             | Demo in-memory: list/create/detail/edit dan lifecycle; bukan backend CRUD             |
| Modul lain            | Explicit routes dengan capability guard dan pending integration/contract reference    |

## Pemeriksaan

```sh
pnpm typecheck
pnpm check:boundaries
pnpm lint
pnpm format:check
pnpm check:i18n
pnpm test
pnpm build
pnpm test:e2e
```

`check:i18n` memeriksa key/type JSON secara rekursif; unit tests juga memeriksa parity namespace yang benar-benar dikomposisikan. E2E authenticated membutuhkan IAM/Payment lokal dan akun test yang berfungsi; kegagalan login/backend bukan alasan untuk bypass autentikasi.
