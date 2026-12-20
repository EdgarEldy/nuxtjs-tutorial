# Customers

[Version française](../fr/07-customers.md)

- `GET /customers` (list with debounced name search) and `GET /customers/{id}` require an
  authenticated session and use `api`; no read here is public.
- The detail view shows one row per order (`order_id`), not per distinct product: the same
  product ordered twice appears as two rows, each with its own total.
- `GET /customers/{id}/orders` provides the paginated order history, shown separately.
- Create, edit and delete require ADMIN. Creating or editing with an email already in use
  returns `422`; the row and form are retained with the server message.

See also: [08-orders.md](./08-orders.md), [04-core-and-auth.md](./04-core-and-auth.md).
