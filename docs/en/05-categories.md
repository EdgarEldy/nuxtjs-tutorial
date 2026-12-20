# Categories

[Version française](../fr/05-categories.md)

- `GET /categories` (list, server-rendered) and `GET /categories/{id}` (detail with products)
  are public and use `publicApi`.
- Create, edit and delete (`POST`, `PUT`, `DELETE /categories/{id}`) require the ADMIN role and
  use `api`.
- A deletion refused by the server with a `422` status (category still has products) keeps the
  row displayed and shows the server message; it is never treated as a silent success.
- List and detail pages explicitly show loading, error, empty and data states.

See also: [06-products.md](./06-products.md), [03-conventions.md](./03-conventions.md).
