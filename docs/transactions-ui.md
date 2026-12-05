# Transactions UI preview

- `/payments/transactions` is the authenticated records list. It uses demo Payment DTO fixtures and does not make live financial requests.
- `/payments/transactions/[transactionId]` is the detail page, based on the `01:18:31` reference. The server checks the same capability as the list and returns 404 for unknown fixture IDs. The detail layout uses information cards and a blue summary with JSON preview of the demo record and reference copying.
- The list has no status tabs, multi-search dialog, or saved view picker. Use the search input directly, including comma- or semicolon-separated values, and the period/status/channel and advanced filters. View still controls columns, density and pinning.
- The shared table keeps sticky headers and pinned references with opaque surfaces. Sortable headers announce the primary sort; pagination shows page numbers, previous/next and the result range. Money stays right-aligned and dates use UTC.
- CSV is generated from the demo data. Callback and provider resync remain unavailable; no financial mutation is exposed.
