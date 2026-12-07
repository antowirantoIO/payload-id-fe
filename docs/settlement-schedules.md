# Settlement schedules (demo)

Open **Merchants → Merchant detail → Settlement → Settlement schedules**. The table lives at `/merchants/[merchantId]?tab=settlement#settlement-schedules`, and schedule detail lives at `/merchants/[merchantId]/settlement-schedules/[scheduleId]`. Both require merchant access and the `accounting/schedules` capability (`settlement.read`). The old `/settlements/schedules` URLs redirect to the Merchants list because they don't identify a merchant.

Demo fixtures use the merchant and tenant IDs returned by the existing IAM merchant detail request. The browser replays validated events from `sessionStorage`, keyed by user, workspace, tenant, and merchant. Reloading in the same tab preserves changes; the old standalone demo's synthetic-merchant data is not carried over. Nothing calls Accounting or Payment, runs the scheduler, changes live configuration, or moves funds.

## Accounting API reference

| UI                     | Go Accounting endpoint                                | Contract                                                                                                                                                                        |
| ---------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Merchant schedule list | `GET /api/v1/settlement-schedules?merchant_id=<uuid>` | Returns the current merchant's schedule configurations. Sorting, pagination, and CSV operate locally in the demo.                                                               |
| Schedule detail        | `GET /api/v1/settlement-schedules/{id}`               | Returns `{ config, windows }`, including activity status, timestamps, and the WIB cut-off and execution times.                                                                  |
| Add schedule           | `POST /api/v1/settlement-schedules`                   | Accepts `tenant_id`, `merchant_id`, `channel_code`, `settlement_type`, `settlement_mode`, and `windows`. The API returns a config; mock detail also shows the supplied windows. |
| Delete schedule        | `DELETE /api/v1/settlement-schedules/{id}`            | Deletes the config and its windows; the demo requires confirmation.                                                                                                             |

The HTTP router requires `settlement.update` for mutations and bypasses permission checks for platform tenants. The demo follows this for platform workspaces or callers with the explicit permission, within the scoped fixtures. It does not rely on client-side checks for any live access. Before wiring the API, verify merchant and tenant authorization for list, detail and delete on the backend. The Go use case has an update method, but the HTTP router does not expose update, activate, or deactivate, so these are not shown as actions.

The API supports `T+0_REALTIME`, `T+0_BATCHING`, `T+1`, and `T+2`, with `WALLET` and `BANK` modes. Real-time is wallet-only without windows; all other types require at least one window. Times must use `HH:MM`; cut-off end minutes are inclusive, overnight intervals wrap at midnight, and intervals cannot overlap. The demo uses a fixed channel catalog and a UI limit of 24 windows. CSV is mock-only and marked with `data_source=DEMO`.

Reference: `services/accounting/internal/handler/http/schedule_config_handler.go`, `handler/http/dto/{request,response}/schedule_config.go`, `usecase/schedule_config_usecase.go`, and `scheduler/settlement_scheduler.go` in the Go backend.
