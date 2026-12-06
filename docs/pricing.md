# Pricing demo

`/pricing` is the dashboard entry point. It presents only the areas enabled for the authenticated workspace. Pricing records are synthetic and local: no Accounting, Provider, Payment, ledger, or charge is triggered. Validated events are replayed from `sessionStorage`, scoped to the user and workspace. Reloading the same tab retains changes; history is not a shared audit log.

## Backend mapping

The references below are the routes and request/response DTOs in `services/accounting/internal/handler/http` and `services/provider/internal/handler/http` in the Go backend. The demo uses the same fee component names, decimal-string inputs, direction enums and UUID relationships. It uses an IDR-only synthetic catalog scoped to the current tenant, including in platform workspaces.

| Screen                       | Service and API (under `/api/v1`)                                                                                            | Permission                                           |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `/pricing/rules`             | Accounting `GET /fee-rules`, `GET /fee-rules/{id}`, `GET /fee-rules/{id}/history`, `GET /fee-rules/{id}/tiers`               | `fee.read`                                           |
| Create / clone / import      | Accounting `POST /fee-rules`, `POST /fee-rules/{id}/clone` (`target_merchant_id`), `POST /fee-rules/bulk` (multipart `file`) | `fee.create`                                         |
| Edit / deactivate / add tier | Accounting `PUT /fee-rules/{id}`, `DELETE /fee-rules/{id}`, `POST /fee-rules/{id}/tiers`                                     | `fee.update`                                         |
| Simulator                    | Accounting `POST /fee-rules/simulate`                                                                                        | `fee.read`                                           |
| `/pricing/markups`           | Accounting `GET /tenant-fee-markups`, `POST /tenant-fee-markups`                                                             | `fee.read`, `fee.create`                             |
| `/pricing/provider-fees`     | Provider `GET /fees`, `GET /fees/{id}`, `POST /fees`, `PUT /fees/{id}`, `DELETE /fees/{id}`                                  | `fee.view`, `fee.create`, `fee.update`, `fee.delete` |

The markup detail route is a local view of a list item, not a separate API endpoint. The markup form's common fee-type field corresponds to `markup_type` in Accounting. No edit/delete is shown for markups and no edit/delete is shown for tiers because there are no corresponding HTTP routes. CSV exports are local. Bulk import uses the backend's required headers plus supported optional columns, previews per-row outcomes, accepts at most 100 rows / 256 kB, and skips invalid rows. It also reapplies validation at confirmation.

## Simulation and safeguards

- Enter a rate as a **decimal ratio** (`0.015` = `1.5%`), not whole percentage points. Fee math keeps exact decimals before display. Fee bounds of zero are treated as unset.
- For the selected merchant, provider, channel and direction, use an effective merchant rule or fall back to a default rule in the mock workspace. Apply the matching volume-zero tier if present, then add the optional provider fee input and applicable tenant markup. As in `FeeUseCase.SimulateFee`, the provider fee is manually supplied (blank = zero); the Provider fee list is not looked up automatically. A negative net is displayed with a warning, not saved.
- Mock-specific safeguards include overlapping effective-date and volume-tier checks, a confirmation reason for deletes/deactivation, revision checks, and rejection of duplicate events and out-of-scope IDs. Cloning copies the source date range and base formula, not volume tiers, matching the Go clone use case.
- Status is derived from active flag and inclusive UTC dates: effective, scheduled, expired, or inactive. Accounting deactivation preserves the row and its history; deleting a provider fee removes it from the list.
