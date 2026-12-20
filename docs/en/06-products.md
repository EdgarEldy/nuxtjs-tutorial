# Products

[Version française](../fr/06-products.md)

- `GET /products` (filterable, server-rendered list) and `GET /products/{id}` are public via
  `publicApi`. The `categoryId`, `productName`, `minPrice`, `maxPrice` filters reset the
  current page and omit empty values.
- The category selector loads every page of available options, never silently truncating the
  list.
- Create, edit and delete require ADMIN and use `api`.
- A concurrent modification (`PUT /products/{id}`) can return `409`: the form stays open, the
  server message is shown and a reload is offered before retrying.

See also: [05-categories.md](./05-categories.md), [08-orders.md](./08-orders.md).
