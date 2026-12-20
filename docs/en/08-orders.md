# Cart and orders

[Version française](../fr/08-orders.md)

- Every cart and order route requires an authenticated session and uses `api`.
- The cart (`GET /cart`, `POST /cart/items`, `PATCH /cart/items/{itemId}`,
  `DELETE /cart/items/{itemId}`, `DELETE /cart`) supports adding, updating and removing items.
  Its displayed total is only an **estimate**, clearly labelled as such.
- Creating an order first adds items to the cart, then calls `POST /orders` **with no request
  body**; the server's returned `total_amount`, shown after checkout, is authoritative.
- Editing an existing order goes directly through `PUT /orders/{id}` with
  `{ customer_id, product_id, quantity }`, without going through the cart.
- `customer` and `product` can be `null` in an order response; the UI displays them as missing
  without crashing, and lets a missing reference be selected during editing.
- `GET /orders` has no documented server-side filter by customer, product or status; filters on
  the screen apply only to the loaded page and are labelled accordingly. The displayed count
  remains the server count.
- Status changes (`PATCH /orders/{id}/status`) and deletion require ADMIN.

See also: [07-customers.md](./07-customers.md), [06-products.md](./06-products.md).
