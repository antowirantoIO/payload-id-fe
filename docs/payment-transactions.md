# Payment transactions

`/payments/transactions` reads Payment data through the authenticated dashboard API. It does not fall back to demo data. Configure `PAYMENT_API_URL` on the server. The dashboard requires `transaction.read` and forwards the current session bearer so Payment applies its tenant and merchant scope. Browser requests cannot override that scope.

| Dashboard API | Payment API |
| --- | --- |
| `GET /api/payments/transactions` | `POST /api/v1/transactions` |
| `POST /api/payments/transactions` | `POST /api/v1/transactions/query` |
| `GET /api/payments/transactions/{id}` | `GET /api/v1/transactions/{id}` |
| `GET /api/payments/transactions/{id}/history` | `GET /api/v1/transactions/{id}/history` |

The dashboard uses the structured POST. Deploy Payment with the new query endpoint before deploying the dashboard. The legacy list remains available for existing callers.

```json
{
  "page": 1,
  "per_page": 10,
  "query": {
    "quick": [{ "field": "environment", "operator": "in", "values": ["PRODUCTION"] }],
    "filter": {
      "combinator": "or",
      "conditions": [
        { "field": "paid_at", "operator": "between", "values": ["2026-11-14", "2026-11-14"] },
        { "field": "settlement_status", "operator": "in", "values": ["SETTLED"] }
      ]
    },
    "sort": [{ "field": "amount", "desc": true }],
    "search_terms": ["ORDER-123", "Customer Name"]
  }
}
```

Session scope, quick filters, the advanced group, and multi-value search are joined with AND. Terms inside the search group match any transaction ID, reference, payment code, customer name, or email. The advanced group supports AND/OR across reference, external ID, customer name/email, status, type, environment, channel, amount, settlement, and created/paid/expired dates. UTC dates accept calendar days and minute selections; numeric comparisons use exact decimal strings. Payment applies the same predicates to count and data queries, and uses the record ID to break sort ties. Merchant display names are enriched from IAM after the query and are not a supported sort column.

The page and selection CSV actions export those rows only, not the entire filtered result set.

This integration does not add transaction write operations. The original callback and resync dialogs remain as unavailable previews. Callback retry in Open targets a callback log, not a Payment transaction. Provider resync would require a provider inquiry and a Payment status-transition workflow; neither can be substituted with a forced status change.
