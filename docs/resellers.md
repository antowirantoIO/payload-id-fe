# Reseller management

`/resellers` is the platform directory. The old `/resellers/manage` path redirects here. The directory uses the shared workspace table for search, status/tier/date filters, sorting, pagination, and CSV export of matching records. The CSV excludes contact details and legal identifiers.

- **Onboard:** Add a reseller with a unique code, name, contact email, and tier. Optional fields cover the domain, contact details, and legal identifiers. IAM creates the reseller as `PENDING`. The code is immutable after creation.
- **Review:** Open `/resellers/[id]`. The record summary and lifecycle actions remain visible while switching between Overview, Merchants (`?tab=merchants`), and Channel access (`?tab=channels`). The merchant tab only returns records linked to the open reseller.
- **Operate:** Use the direct action buttons to activate, suspend, reactivate, or terminate, subject to the current status. Every action requires confirmation. Termination has no reverse transition. Suspended and terminated resellers cannot be edited.
- **Manage channels:** View the current allowed codes or replace the allowlist. No configured restriction means all channels are allowed. The IAM channel-access endpoint requires a nonempty replacement, so this screen does not offer a reset to unrestricted. Operations must use channel codes from their actual catalog.

The BFF uses the signed IAM `/tenants` and `/merchants` endpoints, validates CSRF on writes, and rejects non-platform workspaces and non-reseller IDs. The directory requires `tenant.view`; creation requires `tenant.create`; profile, status, and channel changes require `tenant.update`; related merchants require `merchant.view`. The current IAM status request supports `ACTIVE`, `SUSPENDED`, and `TERMINATED`, but not `REJECTED` or a reason field. Branding, custom-domain verification, and financial settlement are separate workflows, not simulated here.
