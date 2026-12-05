# Payloads portal UI baseline

The SingleFile captures in `reference/` are the design source for the entire frontend. Use the same foundation for Platform, Reseller and Merchant. The captures are visual fixtures, not app templates: do not ship their HTML, merchant or transaction records, external links, logos, or embedded scripts.

## Shared foundation

| Element         | Reference target at 1440px                                                                              |
| --------------- | ------------------------------------------------------------------------------------------------------- |
| Canvas          | Fixed vertical gradient from pale blue to pale lime                                                     |
| Sidebar         | 260px, translucent white, 28px outer corners; 35px desktop navigation rows                              |
| Toolbar         | White 65px surface inset about 23px from the workspace edges and 12px from the top; 16px corners        |
| Main            | 23px horizontal gutters; 16px gap below toolbar                                                         |
| Typography      | Inter, 13px general UI, 12px metadata/table copy, 19px page title                                       |
| Controls        | Blue `#064CAD` primary; 38px desktop fields with 8px corners; pill list actions and filters where shown |
| Tables          | Blue 36px context band, white data grid and pagination, 20px frame; minimum row heights: 36 / 46 / 56px |
| Record surfaces | White panels, fine separators, 12–20px corners; blue context band on compact summary                    |

Use semantic tokens from `src/app/globals.css`. Keep table text, keyboard focus, interactive boundaries and labeled status colors readable. Dark mode uses the same geometry with independent colors; the source files only capture light mode. Mobile drawer and table overflow preserve the shared pattern without forcing desktop widths.

## Applying the reference

- **Overview:** blue gradient hero, separate metric cards, and white content sections. Only show metrics backed by the current workspace API.
- **Menu lists:** `/payments/transactions` is the canonical implementation of the Transaction Records capture. Use `WorkspaceListHeader` and `TableWorkspace` for the title and actions, inline search, filters, sort, View, blue results band, and numbered pagination. Transactions, Payouts, Merchants, Providers, Channels, and Routing share this contract. Use the Status filter instead of status tabs and `Record scope` for archive browsing. Do not add multi-search dialogs or saved views. Keep Payloads columns, permissions and actions. Demo data should never say “Production · Live data”.
- **Date filters:** Use `WorkspaceDatePicker` for quick and advanced filters. The Bayarind `2：04：03 AM` capture defines the anchored popover: presets to the left of the Monday-first calendar, month and year navigation, and UTC time inputs and Apply below. On narrow screens, place presets above the calendar.
- **Transaction Detail (01:18:31):** standalone detail page, with field cards on the left and a blue-banded summary on the right. Use the actual DTO fields and keep the reference link shareable within the authenticated workspace.
- **Business Data (01:30 captures):** left identity panel and right information sheet. Merchant create/edit uses the same composition with section navigation, numbered groups, and a responsive two-column field grid. Partner forms use the shared control dimensions and grid spacing. Only show authorized profile fields; unsupported document and banking controls are not rendered.
- **QRIS Merchant Detail (01:10:54):** Merchant Detail and Transaction Detail share `RecordLayout`, `RecordCard`, and `RecordSummary` for stacked information cards and a right-hand summary. Merchant lifecycle controls and activity remain available without tabs; the snapshot does not create a QRIS product route or capability in Payloads.
- **Density:** all `DataTable` appearances use Compact (36px), Normal (46px), and Comfortable (56px) minimum row heights. Rows may expand for longer content or larger controls.
- **Other pages:** inherit the same shell, typography, controls and surface tokens. Use `WorkspaceHeader` and `WorkspacePanel` for informational and pending landings; keep redirects and do not present unsupported features as empty ledgers. Do not bypass permissions to make a screenshot match. Preserve en/id labels and mobile/keyboard behavior.

## Verification

Render the reference offline, with scripts disabled. Compare screenshots at the same viewport size. At 1440px, start with sidebar and toolbar dimensions, gutter offsets, headline typography, card radii and table geometry. Then inspect 768px and 390px for layout overflow. Record deviations explicitly: role-specific navigation and data, unsupported screens, responsive behavior, and accessibility adjustments. A matching foundation is not a claim of full pixel equality for screens with different data or behavior.
