# Shared table workspace

Payments / Transactions is the canonical menu list. Payouts, Merchants, Providers,
Channels and Routing use the same `TableWorkspace` composition from
`src/components/shared/data-table/table-workspace.tsx`.

## Shared presentation

- `WorkspaceListHeader`: page title and shared `Refresh data` / `Export CSV`
  actions. Supply refresh only where it reloads data, and a domain-specific create
  action only where permitted.
- `TableWorkspace`: feedback notice, blue results band, table frame, loading/error
  presentation, toolbar, column controls, selection/bulk bar and pagination.
- `WorkspaceToolbar`: inline search, `Created date` and `Paid date` where available,
  quick filters, advanced filters/chips, reset, sorting, density and column visibility.
  Search, Sort and View share the first row. A separate row groups quick filters
  apart from Advanced filters and Reset; on narrow screens quick filters use two
  columns. Applied filters appear in their own labeled strip below.
- Use Status instead of tabs and `Record scope` for current/archived records. Do not
  add list tabs, multi-search dialogs or saved views.

Use `WorkspaceDatePicker` from `src/components/shared/date-picker` for date
filters, including advanced date conditions. It follows the Bayarind
`2：04：03 AM` capture: six range presets, a Monday-first calendar with month and
year controls that replace the day grid with inline choices, optional UTC time
inputs (off by default), and explicit Apply. Closing a picker
discards the draft. When time is off, ranges include both full UTC dates.

`TableWorkspace` accepts the existing `DataTable` data, columns and controlled-state
props. Its `toolbar` object supplies search/filter state, callbacks, filter fields,
quick-filter field IDs and sort options. `onDensityChange` lives at workspace level;
the same density is passed to the table and its View controls. Sticky headers,
column pinning and column resize are enabled consistently by the composition.

Optional `notice`, `loadingLabel` and `error` props add the corresponding
shared presentation. `error` supplies title, description, retry label, preserved-state
hint and retry callback. `summaryBand` and `footerSummary` have localized count
and range defaults. Bulk actions are supplied through the existing `bulkActions` API.

## Domain responsibilities

Pages retain queries, tenant/permission checks, filtering data, export logic,
and mutation eligibility. Shared components do not import
Merchant or Transaction types and do not call APIs. Transaction field labels are
provided by `useTransactionTableConfig`; merchant fields and sort options live in
`features/merchants/lib/table-config.ts`.

Merchant forms, detail cards and lifecycle rules remain domain components.
The table composition is not a template for forms, dashboards, or pending integrations.

Record links open dedicated pages. Payout, Provider, Channel and Routing details
follow Transaction Detail's breadcrumb, back link, cards and summary layout.
Editing and confirmation dialogs are separate from record navigation. Partner demo
changes are kept while navigating within the feature, not persisted on a reload.
