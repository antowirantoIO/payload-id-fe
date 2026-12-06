# Reconciliation batches (demo)

`/reconciliation/batches` and `/reconciliation/batches/[batchId]` use the existing workspace capability `accounting/reconciliation` (`recon.read`). Data is synthetic. The feature makes no requests to Accounting, Payment, or providers; it does not update transactions, balances, disputes, or accounting records. Use only synthetic files. Validated demo events (including mapped CSV rows) persist in `sessionStorage` for the current user/workspace and tab. This is not a server audit trail.

## Go Accounting mappings

| UI                     | Endpoint                                                   | Demo behavior                                                                                                                                                                           |
| ---------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| List batches           | `GET /api/v1/recon/batches`                                | Mirrors `ReconBatchResponse`. The API accepts `page`, `per_page`, `provider_id`, `status`, `start_date`, `end_date`; search, source filtering, alternate sorts, and list CSV are local. |
| Batch detail and items | `GET /api/v1/recon/batches/{id}` and `/{id}/items`         | Uses the same scoped record; mirrors `ReconItemResponse` and preserves optional IDs and monetary decimal strings. Item search, status filtering, and pagination are local.              |
| Summary and export     | `GET /api/v1/recon/batches/{id}/report` and `/{id}/export` | Shows counts, amounts, match rate, and status breakdown. Downloads a demo CSV for matching detail rows; does not generate a backend export job or file.                                 |
| Manual trigger         | `POST /api/v1/recon/trigger`                               | Takes `provider_id` and `recon_date`. Reuses the latest same-provider/date import in the tab, or synthetic provider records.                                                            |
| Preview and import     | `POST /api/v1/recon/import/preview` and `/import`          | Parses CSV in the browser and displays auto-mapped columns and sample rows. Creates a simulated batch for the selected provider/date.                                                   |

The mock accepts `provider_reference_id`, `amount`, `status`, `transaction_date` and a subset of the backend aliases (shown in the preview). It limits CSVs to 128 KiB and 50 data rows; supports IDR and `YYYY-MM-DD`; and omits custom column overrides, fee matching, live threshold auto-resolution, and other optional provider fields. Download the sample CSV to try the flow. The simulated matcher compares by provider reference against a fixed internal dataset. New runs complete immediately as `DAILY_AUTO` (as constructed by the Go use case) with `MANUAL` or `FILE_IMPORT` as `data_source`. `total_unmatched` includes all nonmatched items, `total_disputed` is simulated, and the batch amount difference is the absolute difference of both totals, not the sum of item differences.

Writes respect `recon.trigger` and `recon.import`, including the Accounting platform bypass. New batches use the caller's tenant. The live contract is defined in `services/accounting/internal/handler/http/recon_handler.go`, `handler/http/dto/response/recon.go`, `handler/http/router.go`, and `usecase/recon_usecase.go` in the backend.

## Dispute workflow

Each actionable mismatch in a completed demo batch has a dispute. Open it from the item or browse the batch-filtered queue at `/reconciliation/disputes?batch=<id>`. The detail page keeps the original evidence, activity, and decision visible and links back to the source batch. Resolving a dispute updates the outstanding count and the item's `resolved_status` in the export; the original classification and batch totals are historical and do not change.

| UI                  | Accounting endpoint under `/api/v1/recon/disputes` | Rule                                                                                                                  |
| ------------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Queue / detail      | `GET /`, `GET /{id}`                               | Read via `recon.read`, same workspace as the batch.                                                                   |
| Assign / add note   | `PATCH /{id}/assign`, `PATCH /{id}/notes`          | Use a demo operator or nonblank note. The mock freezes finalized cases and does not notify real users.                |
| Start investigation | `PATCH /{id}/investigate`                          | `OPEN` → `INVESTIGATING`.                                                                                             |
| Escalate            | `PATCH /{id}/escalate`                             | `INVESTIGATING` → `ESCALATED`; mock requires a reason in local history and a target different from the assignee.      |
| Resolve             | `PATCH /{id}/resolve`                              | Open, investigating, or escalated → resolved; requires a resolution type and notes. No close/reopen route is exposed. |

Actions use `recon.resolve` or Accounting's platform bypass. Mock events are tab-local and revision-checked. Internal adjustment requires linked records with equal amounts and a successful provider status; write-off requires a positive amount at stake. All resolution choices, including refund and adjustments, record a decision only. No Payment correction, accounting journal, or provider side effect is executed.
