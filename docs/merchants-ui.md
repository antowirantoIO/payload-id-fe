# Merchant workspace

`/merchants` and `/merchants/manage` render the same authenticated, merchant-view-permission-protected workspace. `/merchants/performance` remains a separate pending integration.

The workspace loads merchant records and activity from IAM through the BFF. Create, edit and lifecycle changes use the existing merchant API; browser tests mock the merchant API so they do not mutate live records.

Routes: `/merchants` (list), `/merchants/create`, `/merchants/[merchantId]` (detail), `/merchants/[merchantId]/edit`. Detail uses stacked information cards with a blue summary, lifecycle actions and activity. Create/edit uses the Business Data form pattern with section navigation. Unknown records display a not-found explanation and a return link.

The list uses the same `TableWorkspace` as Payments / Transactions: inline search, quick and advanced filters, sorting, View options, selection, export and pagination. Merchant code and checkbox columns are pinned by default. Status, tier and period filters narrow advanced AND/OR results. There are no list tabs, multi-search dialogs or saved views.

Fields follow the IAM DTOs. Client-side lifecycle checks reject ineligible selections and require a reason before changes; they do not replace backend authorization or validation.
