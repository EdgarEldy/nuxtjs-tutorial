# Code conventions

[Version française](../fr/03-conventions.md)

- `<script setup lang="ts">` and strict TypeScript everywhere; no `any` and no non-null
  assertions.
- Services contain no UI logic and no navigation; components never import Axios directly.
- Validation uses Zod schemas (type inference) and Vuetify `:rules` on `variant="outlined"`
  fields; dialogs stay open on validation or business errors.
- API field names are preserved as-is, including snake_case (`unit_price`, `role_name`,
  `total_amount`).

## Error mapping

| HTTP status | `AppError.kind` |
|---|---|
| 400 | `VALIDATION` |
| 401 | `UNAUTHENTICATED` |
| 403 | `FORBIDDEN` |
| 404 | `NOT_FOUND` |
| 409 | `CONFLICT` |
| 422 | `BUSINESS_RULE` |
| 5xx | `SERVER` |
| network | `NETWORK` |

## Pagination

The API uses zero-based pagination (`page` starts at 0) in `PageResponse`. Vuetify display
components that paginate from 1 must convert the index for display only, never changing the
value sent to the API.

See also: [02-architecture.md](./02-architecture.md).
