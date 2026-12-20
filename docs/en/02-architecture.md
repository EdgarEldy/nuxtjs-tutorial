# Architecture

[Version française](../fr/02-architecture.md)

## Local layers

Each domain (`auth`, `administration`, `categories`, `products`, `customers`, `orders`) is a
local Nuxt layer under `layers/<domain>/`, with its own `nuxt.config.ts` and its own
`app/pages`, `app/components`, `app/composables`, `app/services`, `app/types` directories.
Nuxt merges layers with the root application, which takes precedence. Routing stays
file-based: a page file determines its URL, with no separate route table.

## Request flow

```text
Nuxt page -> Vue Query composable -> service -> Axios client -> API
```

A service returns `res.data.data` (unwrapping `ApiResponse<T>` or `PageResponse<T>`) and
contains no navigation or notification logic. Vue Query composables expose queries and
mutations to pages; components never call Axios directly.

## HTTP clients

Two Axios clients coexist: `publicApi`, without an `Authorization` header, for public category
and product reads, and `api`, which attaches the current Bearer token, for everything else.
Errors from both clients are normalized into `AppError` by a central error mapper.

## QueryClient and SSR

A `QueryClient` is created per Nuxt application / per server request, never in a shared
singleton. During server rendering, only explicitly marked public queries are dehydrated into
the Nuxt payload; the browser rehydrates them without an unnecessary extra request. Protected
queries only run after session restoration and verification on the client, and never appear in
the initial HTML or payload.

## Session isolation

Customer, order and cart caches are isolated by `jti` (the JWT token id). A session change
cancels and removes in-flight private queries so a late response cannot surface the previous
user's data.

See also: [03-conventions.md](./03-conventions.md), [04-core-and-auth.md](./04-core-and-auth.md).
