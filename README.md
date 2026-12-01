# nuxtjs-tutorial

Build a **Nuxt 4 and Vue 3** ShopAdmin management application connected to a REST API with
Axios and TanStack Query. The application covers authentication, users, roles, permissions,
categories, products, customers, orders and cart checkout.

This document specifies the application to be built, its real backend integration,
architecture, server-side rendering, session management and feature-by-feature implementation.

## Table of contents

- [What is Nuxt?](#what-is-nuxt)
- [Application overview](#application-overview)
- [Installation and configuration](#installation-and-configuration)
- [References and scope](#references-and-scope)
- [Backend contract](#backend-contract)
- [Tech stack](#tech-stack)
- [Branching strategy](#branching-strategy)
- [Project structure](#project-structure)
- [Working with the REST API](#working-with-the-rest-api)
- [Rendering and SSR security](#rendering-and-ssr-security)
- [Authentication and RBAC](#authentication-and-rbac)
- [Error handling](#error-handling)
- [Forms](#forms)
- [Design and accessibility](#design-and-accessibility)
- [Testing strategy](#testing-strategy)
- [feature/core-architecture](#featurecore-architecture)
- [feature/auth](#featureauth)
- [feature/rbac](#featurerbac)
- [feature/categories](#featurecategories)
- [feature/products](#featureproducts)
- [feature/customers](#featurecustomers)
- [feature/orders](#featureorders)
- [feature/docs](#featuredocs)
- [Order of work](#order-of-work)
- [Code conventions](#code-conventions)
- [Git workflow](#git-workflow)
- [Concepts covered](#concepts-covered)
- [Deployment and limitations](#deployment-and-limitations)
- [Troubleshooting](#troubleshooting)

## What is Nuxt?

**Vue** is a JavaScript framework for building user interfaces from reactive components. It
provides features such as templates, `ref`, `computed` and the Composition API. A Vue
application can be built with tools and libraries chosen and configured by its developers.

**Nuxt** is a higher-level framework built on **Vue**. It uses Vue for the interface and
provides an application structure, conventions and integrated tooling around it. Nuxt does
not replace Vue: a Nuxt application still uses Vue components, templates, composables and
`<script setup lang="ts">`.

### What Nuxt adds to Vue

| Concern | Vue application | Nuxt application |
|---|---|---|
| Components | Vue renders components and manages reactivity. | Uses the same Vue components and reactivity. |
| Routing | Typically add and configure Vue Router and its routes. | Uses Vue Router and generates routes from page files. |
| Rendering | Commonly renders in the browser; SSR is possible with additional setup. | Provides server-side rendering by default and supports client-side or hybrid rendering. |
| Shared page structure | Assemble shared layouts through components and routing. | Layout files and `<NuxtLayout>` provide a built-in layout convention. |
| Data fetching | Choose libraries and coordinate browser/server fetching when using SSR. | Provides SSR-aware data-fetching utilities and payload handling; other libraries can also be integrated. |
| Application setup | Choose and configure build tools and integrations. | Supplies build defaults, auto-imports, plugins, modules and directory conventions. |
| Server and deployment | Choose and configure a server when one is needed. | Includes the Nitro server engine and build targets for several hosting environments. |

These are differences in **defaults and integration**, not capabilities exclusive to Nuxt.
Vue can use routing, SSR, layouts and server APIs with the appropriate libraries and setup.
Nuxt makes common choices available together and adds conventions; in exchange, developers
need to understand those conventions and, for SSR, both server and browser execution.

For example, a Vue application can explicitly register a product route in Vue Router. In
Nuxt, a page named `app/pages/products/[id].vue` defines that route by convention. Both
pages can use the same Vue component syntax to display a product.

Nuxt also includes **Nitro**, its server engine. Nitro can render pages and serve application
server endpoints, but it does not replace this project's separate REST backend. The backend
remains responsible for business data, authentication and authorization.

### How this project uses Nuxt

| Nuxt feature | Purpose in ShopAdmin |
|---|---|
| File-based pages | Create URLs from files in `app/pages/` and the domain layers. |
| Layouts | Share the ShopAdmin shell or the authentication layout across pages. |
| Route middleware | Check the restored session and role before displaying protected pages. |
| Plugins and modules | Integrate Vuetify, Pinia, Axios and Vue Query with the Nuxt application. |
| Local layers | Group the pages, components, services and composables of each domain. |
| Universal and client rendering | Render the public catalog on the server; run protected pages in the browser. |
| Runtime configuration | Separate the private server API address from the browser API base. |
| Nitro | Run the Nuxt server that renders the public pages and serves the application. |

### Pages, navigation and layouts

Nuxt generates Vue Router routes from page filenames, so this project does not define a
separate router table for each feature. For example:

| Page file | URL |
|---|---|
| `app/pages/index.vue` | `/` |
| `layers/products/app/pages/products/index.vue` | `/products` |
| `layers/products/app/pages/products/[id].vue` | `/products/:id` |
| `layers/customers/app/pages/customers/[id]/orders.vue` | `/customers/:id/orders` |

`[id]` is a dynamic route parameter; a detail page reads it through `useRoute()`. Links use
`<NuxtLink>` so navigation after hydration normally happens in the browser without a full
page reload. On a direct URL visit or reload, the request first reaches the Nuxt server.

`app/app.vue` places `<NuxtPage />` inside `<NuxtLayout>`. The default layout supplies the
ShopAdmin navigation drawer, app bar and content area; authentication pages select the auth
layout through `definePageMeta`. Pages select named route middleware in the same way. Nuxt
route middleware runs in the Vue application and is distinct from Nitro server middleware.
It controls navigation, not access to the backend API.

### Auto-imports, plugins and layers

Nuxt automatically imports Vue APIs and recognized components and composables, so a page can
use `ref`, `useRoute()` or a shared component without declaring every import. Application
services and types are imported explicitly; nested composables may need an explicit import or
an `imports.dirs` configuration. Auto-imports do not change where code runs: a composable
called during SSR must also be safe on the server.

Plugins in `app/plugins/` run when Nuxt creates an application. They configure integrations
such as Vuetify and Vue Query; `.client.ts` and `.server.ts` suffixes restrict a plugin to
one environment. A **module** configures or extends Nuxt, while a **layer** groups reusable
application files and configuration. This project uses local layers to separate domains such
as products and orders without creating separate applications.

### Configuration and the server

`nuxt.config.ts` configures modules, rendering rules and `runtimeConfig`. Values under
`runtimeConfig.public` are available to browser code; private values are server-only. For
example, the browser calls the same-origin `/api/v1` proxy, while server-side public catalog
requests use a configured internal API URL. Never put secrets in public configuration.

The Nuxt server and the REST backend are different processes: a browser requests pages from
Nuxt, and Nuxt or the browser requests domain data from the backend. `server/` is reserved
for optional Nitro-only code, not for duplicating the backend's business API.

## Application overview

ShopAdmin is an interactive administration application, not a static mockup. Its screens
read and update real records through the REST API:

| Area | Application behavior |
|---|---|
| Authentication | Register and activate accounts, sign in, manage a session and recover passwords. |
| Administration | Manage users, roles and permissions, subject to API authorization. |
| Catalog | Browse categories and products; administrators manage their records. |
| Customers | Search customers, manage their details and inspect their order history. |
| Orders and cart | Add products to a cart, check out, inspect orders and manage their status. |
| Dashboard | Show available API-backed counts and order information with clear labels. |

The mockup defines appearance, not data. Counts, records, statuses and monetary totals come
from API responses; no hard-coded examples are presented as actual business data. Where
the API lacks a metric or supported ordering, the UI must not invent one. Errors, empty
results and unavailable data remain visible to the user.

The API is a separate service: the application must not be treated as a replacement backend.
Tests may use MSW or isolated test data, but normal application flows use the configured API.

## Installation and configuration

### Prerequisites

- Node.js 24 and Yarn Classic 1.
- The application source, including `package.json` and `yarn.lock`.
- Access to the existing backend API; its local address in the examples is
  `http://localhost:8080`.

### Initialize a new project

If the application source has not yet been created, scaffold a Nuxt 4 project in a new,
empty directory from its parent:

```bash
yarn create nuxt shop-admin
```

Select Yarn if prompted and ensure the generated manifest targets Nuxt 4. Copy the starter
files, including dotfiles, into `nuxtjs-tutorial/`, without overwriting this README or other
existing files. Use `nuxtjs-tutorial/` as the application root. Install the dependencies
needed for `feature/core-architecture` with `yarn install` and commit the resulting
`yarn.lock` with the manifest. The frozen installation below is for subsequent installs;
the verification commands apply once their scripts have been configured.

### Install dependencies

From the application root, install the versions recorded in the lockfile:

```bash
yarn install --frozen-lockfile
```

### Configure the API

Create `.env` in the application root:

```dotenv
NUXT_API_BASE_URL=http://localhost:8080/api/v1
NUXT_PUBLIC_API_BASE_URL=/api/v1
```

Declare `apiBaseUrl` and `public.apiBaseUrl` in `runtimeConfig` in `nuxt.config.ts` so Nuxt
can apply these environment overrides. The first value is server-only and used for public
SSR requests; the second is available to browser code and must not contain secrets.
Configure the development proxy to forward `/api/v1` to the backend origin. If the backend
address changes, update both the server URL and proxy target. Do not commit local secrets.

Nuxt loads `.env` during development and build; the built server does not load it automatically.
In production, provide environment variables to the server process and configure a same-origin
reverse proxy for `/api/v1`. Restart the development server after configuration changes.

### Run and verify

```bash
yarn dev
```

Open `http://localhost:3000`. Check that the application loads, public catalog pages receive
API data and an existing account can access authenticated flows. Before merging changes, run:

```bash
yarn lint
yarn typecheck
yarn test
yarn test:e2e
yarn build
```

To run the production build locally, use `yarn build` followed by `yarn preview`, with the
API configuration and reverse proxy appropriate to that environment.

## References and scope

- **Contract:** [Backend contract](#backend-contract) describes the API operations and models.
  `contracts/API_CONTRACT.md` retains the specification and `contracts/business.openapi.json`
  is downloaded from `/v3/api-docs`. Document and resolve discrepancies explicitly. Do not
  edit the generated OpenAPI by hand or read backend source code.
- **Design:** the [ShopAdmin mockup](https://claude.ai/artifact/9xN3Xq5UykUbQjmF6Wdtp5)
  is the visual reference for screens and components.
- **Scope:** authentication, profile, users, roles, permissions, categories, products, customers,
  orders and cart.

## Backend contract

The API prefix is `/api/v1`; the paths below are relative to that prefix. Compare the contract
with the downloaded OpenAPI specification and document any differences.

| Item | Rule |
|---|---|
| Response | `ApiResponse<T>`: `success`, `message`, `data`, `timestamp`. |
| Lists | `PageResponse<T>`: `content`, `page`, `size`, `totalElements`, `totalPages`; `page` is zero-based. |
| JSON | Preserve API names, including `first_name`, `role_name`, `unit_price` and `total_amount`. |
| Query parameters | `page`, `size`, `sort` as documented; omit empty filters. |
| Errors | `ProblemDetail`, optionally with `fieldErrors`; never treat an error as an empty result. |
| Authentication | `Authorization: Bearer <token>` on protected requests only. |

### Auth endpoints

| Method | Path | Body | Access | Notes |
|---|---|---|---|---|
| POST | `/auth/register` | `RegisterRequest` | Public | Creates a disabled account and sends a six-digit OTP; 422 if username or email is taken. |
| POST | `/auth/activate-account` | `ActivateAccountRequest` | Public | Activates the account; 400 for invalid or expired code. |
| POST | `/auth/login` | `LoginRequest` | Public | Returns `AuthResponse`; 401 for invalid credentials, locked or disabled account. |
| POST | `/auth/logout` | none | Authenticated | Blacklists the JWT server-side. |
| POST | `/auth/refresh-token` | none | Authenticated | Send the refresh token as Bearer; returns `AuthResponse`. |
| GET | `/auth/me` | none | Authenticated | Returns the current `UserResponse`. |
| POST | `/auth/forgot-password` | `ForgotPasswordRequest` | Public | Sends a reset link; returns a neutral response. |
| POST | `/auth/reset-password?token=` | `ResetPasswordRequest` | Public | Token is a query parameter; 400 if invalid or expired. |

### Users endpoints -- ADMIN required

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/users` | none | Paginated; list entries have empty `roles`. |
| GET | `/users/{id}` | none | Includes roles and permissions. |
| PUT | `/users/{id}` | `UpdateProfileRequest` | 422 if username or email is taken. |
| DELETE | `/users/{id}` | none | Deletes the user. |
| PATCH | `/users/{id}/lock` | none | 422 when locking the current account. |
| PATCH | `/users/{id}/unlock` | none | Returns the updated user. |
| PATCH | `/users/{id}/roles` | `UpdateUserRolesRequest` | Applies additions and removals in one request. |

### Roles endpoints -- ADMIN required

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/roles` | none | Paginated `PageResponse<RoleResponse>`. |
| POST | `/roles` | `RoleRequest` | Creates a role. |
| PUT | `/roles/{id}` | `RoleRequest` | Updates a role. |
| DELETE | `/roles/{id}` | none | 422 while assigned to users. |
| PATCH | `/roles/{roleId}/permissions` | `UpdateRolePermissionsRequest` | Applies additions and removals in one request. |

### Permissions endpoints -- ADMIN required

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/permissions` | none | Paginated `PageResponse<PermissionResponse>`. |
| POST | `/permissions` | `PermissionRequest` | Creates a permission. |
| DELETE | `/permissions/{id}` | none | 422 while assigned to a role. |

### Categories endpoints

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/categories` | Public | Paginated; `products` is empty in list entries. |
| GET | `/categories/{id}` | Public | Detail includes products. |
| POST | `/categories` | ADMIN | Body `CategoryRequest`; returns 201. |
| PUT | `/categories/{id}` | ADMIN | Body `CategoryRequest`. |
| DELETE | `/categories/{id}` | ADMIN | 422 if the category has products. |

### Products endpoints

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/products` | Public | Paginated; filters `categoryId`, `productName`, `minPrice`, `maxPrice`, and `sort`. |
| GET | `/products/{id}` | Public | Product detail. |
| POST | `/products` | ADMIN | Body `ProductRequest`; 404 if the category is missing. |
| PUT | `/products/{id}` | ADMIN | Body `ProductRequest`; 409 on concurrent modification. |
| DELETE | `/products/{id}` | ADMIN | Deletes a product. |

### Customers endpoints

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/customers` | Authenticated | Paginated; optional name `search`. |
| GET | `/customers/{id}` | Authenticated | Detail with ordered `products` and `total`. |
| GET | `/customers/{id}/orders` | Authenticated | Paginated `PageResponse<OrderResponse>`. |
| POST | `/customers` | ADMIN | Body `CustomerRequest`; email must be unique. |
| PUT | `/customers/{id}` | ADMIN | Body `CustomerRequest`. |
| DELETE | `/customers/{id}` | ADMIN | Deletes a customer. |

### Orders endpoints

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/orders` | Authenticated | Flat paginated `PageResponse<OrderResponse>`. |
| GET | `/orders/{id}` | Authenticated | Order detail with customer and items. |
| POST | `/orders` | Authenticated | Cart checkout; no request body. |
| PUT | `/orders/{id}` | ADMIN | Body `OrderRequest`. |
| DELETE | `/orders/{id}` | ADMIN | Deletes an order. |
| PATCH | `/orders/{id}/status` | ADMIN | Body `OrderStatusUpdateRequest`. |

### Cart endpoints -- authenticated

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/cart` | none | Returns the current user's cart. |
| POST | `/cart/items` | `CartItemRequest` | Adds an item and returns the updated cart. |
| PATCH | `/cart/items/{itemId}` | `CartItemUpdateRequest` | Updates quantity and returns the cart. |
| DELETE | `/cart/items/{itemId}` | none | Removes an item and returns the cart. |
| DELETE | `/cart` | none | Clears and returns the cart. |

### Request and response models

The following interfaces mirror the JSON names without a renaming layer:

```ts
interface ApiResponse<T> { success: boolean; message: string; data: T; timestamp: string }
interface PageResponse<T> { content: T[]; page: number; size: number; totalElements: number; totalPages: number }
interface ProblemDetail {
  type?: string; title: string; status: number; detail: string; instance: string
  fieldErrors?: Record<string, string>
}
interface AppError {
  kind: 'VALIDATION' | 'UNAUTHENTICATED' | 'FORBIDDEN' | 'NOT_FOUND' | 'CONFLICT'
    | 'BUSINESS_RULE' | 'SERVER' | 'NETWORK'
  status: number; message: string; fieldErrors?: Record<string, string>
}

interface RegisterRequest {
  first_name: string; last_name: string; username: string; email: string
  password: string; confirm_password: string
}
interface ActivateAccountRequest { email: string; activation_code: string }
interface LoginRequest { email: string; password: string }
interface AuthResponse { access_token: string; token_type: string; refresh_token: string; expires_in: number }
interface ForgotPasswordRequest { email: string }
interface ResetPasswordRequest { new_password: string; confirm_password: string }
interface JwtClaims { sub: string; roles: string[]; permissions: string[]; exp: number; jti: string }

interface PermissionResponse { id: number; resource: string; action: string }
interface PermissionRequest { resource: string; action: string }
interface RoleResponse { id: number; role_name: string; permissions: PermissionResponse[] }
interface RoleRequest { role_name: string }
interface UserResponse {
  id: number; first_name: string; last_name: string; username: string; email: string
  enabled: boolean; account_locked: boolean; roles: RoleResponse[]
}
interface UpdateProfileRequest { username?: string; email?: string }
interface UpdateUserRolesRequest { add?: number[]; remove?: number[] }
interface UpdateRolePermissionsRequest { add?: number[]; remove?: number[] }

interface CategoryRequest { category_name: string }
interface CategoryResponse {
  id: number; category_name: string; created_at: string; updated_at: string
  products: ProductResponse[]
}
interface ProductRequest { category_id: number; product_name: string; unit_price: number; description?: string }
interface ProductImageResponse { id: number; image_url: string; alt_text: string; is_primary: boolean; display_order: number }
interface ProductResponse {
  id: number; product_name: string; unit_price: number; description: string; active: boolean
  category_id: number; category_name: string; images: ProductImageResponse[]
}
interface CustomerRequest { first_name: string; last_name: string; telephone: string; email: string; address: string }
interface OrderedProductResponse {
  order_id: number; product_id: number; product_name: string; unit_price: number
  quantity: number; total: number
}
interface CustomerResponse extends CustomerRequest { id: number; products: OrderedProductResponse[]; total: number }

type OrderStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED'
interface OrderRequest { customer_id: number; product_id: number; quantity: number }
interface OrderStatusUpdateRequest { status: OrderStatus }
interface OrderCustomerResponse extends CustomerRequest { id: number }
interface OrderItemResponse {
  id: number; product_id: number; product_name: string; unit_price: number
  quantity: number; subtotal: number
}
interface OrderResponse {
  id: number; order_number: string; status: OrderStatus
  customer: OrderCustomerResponse; product: ProductResponse
  quantity: number; total_amount: number; items: OrderItemResponse[]
}
interface CartItemRequest { product_id: number; quantity: number }
interface CartItemUpdateRequest { quantity: number }
interface CartItemResponse {
  id: number; product_id: number; product_name: string; unit_price: number
  quantity: number; subtotal: number
}
interface CartResponse { id: number; items: CartItemResponse[]; total: number }
```

The client must also handle `customer` and `product` being `null` in observed responses, as
described below. Client-side tolerance does not change the contractual model.

### Field validation

| Field | Contract rule |
|---|---|
| `email` | Required; valid email format. |
| `username` | Required; 3 to 50 characters. |
| `password`, `new_password` | Required; at least one character; the server applies its policy. |
| `confirm_password` | Required; matches the corresponding password. |
| `activation_code` | Required; exactly six digits. |
| `role_name`, `resource`, `action` | Required and non-blank. |
| `category_name`, `product_name`, `address` | Required and non-blank. |
| `unit_price` | Required and greater than zero. |
| `category_id`, `customer_id`, `product_id` | Required. |
| `telephone` | Required; matches `^\+?[0-9()\-\s]{7,20}$`. |
| `quantity` | Required integer greater than zero. |
| `first_name`, `last_name` | Required and non-blank. |

### Business rules

- Registration creates a disabled account. The user must activate it with the emailed OTP;
  locked accounts cannot log in. A login 401 displays the backend message without redirecting.
- Logout starts server-side token blacklisting and immediately clears the local session.
- Role and permission assignments use a single PATCH with the `{ add, remove }` diff. Do not
  send an empty diff. An administrator cannot lock their own account.
- When deletion returns `422`, retain the row and display the server message. For `409`, keep
  the dialog open and offer to reload.
- Create an order by adding items to the cart and calling `POST /orders` **without a body**.
  The cart total is an estimate; display the server's `total_amount` after checkout. Editing
  uses `PUT /orders/{id}` directly with `{ customer_id, product_id, quantity }`, not the cart.
- `GET /orders` has no documented customer, product or status filters. Filters on the view
  apply only to the loaded page and must be clearly labelled. The count remains the server count.
- The contract declares order `customer` and `product` non-null, but both have been observed
  as `null`. Display missing associations without crashing and allow selecting missing
  references during editing. This compatibility behavior does not change the contract.
- `CustomerResponse.products` has one entry per order, not per distinct product. Paginated
  order history uses `/customers/{id}/orders`.
- Selectors must not silently truncate results at 1,000 entries. Fetch the necessary pages
  and display failures.
- Validate a non-blank category name and a positive price. Document additional rules without
  attributing them to the contract unless specified there.

## Tech stack

| Component | Choice |
|---|---|
| Framework | Nuxt 4, Vue 3, Composition API and `<script setup lang="ts">` |
| Language | TypeScript, strict mode |
| Runtime / package manager | Node.js 24 and Yarn Classic 1 |
| HTTP | Axios: `api` for authenticated calls and `publicApi` for public calls |
| Server state | `@tanstack/vue-query` v5 |
| Client state | Pinia for authentication and session state |
| UI | Vuetify 3, Material Design icons and outlined form fields |
| Validation | Zod schemas and Vuetify `v-form` rules |
| Routing | Nuxt file-based pages, layouts, route middleware and route rules |
| Tests | Vitest, Vue Testing Library, MSW and Playwright |
| Quality | ESLint, Nuxt type checking, build and GitHub Actions CI |

Select mutually compatible Nuxt, Vuetify and module versions for the chosen Node version.
Keep one lockfile and do not commit secrets.

## Branching strategy

| Branch | Role |
|---|---|
| `master` | Stable code; merges from `develop` only. |
| `develop` | Integration branch. |
| `feature/core-architecture` | Nuxt setup, HTTP clients, SSR, theme and shared layout. |
| `feature/auth` | Authentication, session, profile and access-control primitives. |
| `feature/rbac` | Users, roles, permissions and assignments. |
| `feature/categories` | Category list, detail and CRUD. |
| `feature/products` | Product list, filters, detail and CRUD. |
| `feature/customers` | Customer list, detail, order history and CRUD. |
| `feature/orders` | Orders, cart checkout and status management. |
| `feature/docs` | French and English documentation. |

## Project structure

This project organizes domains as **local Nuxt layers**, an officially documented approach
to modular large-scale applications. Nuxt does not prescribe one universal structure; the
following tree is this tutorial's choice.

```text
nuxtjs-tutorial/
  app/
    app.vue
    error.vue                # Nuxt error page
    layouts/                 # ShopAdmin shell and authentication layout
    pages/index.vue          # dashboard
    middleware/              # session and ADMIN role
    plugins/                 # Vuetify, Pinia, Axios and Vue Query
    directives/              # role and permission directives
    components/ui/           # shared states, confirmation, header
    composables/             # auth, permissions, pagination
    stores/                  # Pinia session
    utils/                   # JWT and errors
    types/                   # types used only in the Vue application
  layers/
    auth/
      nuxt.config.ts
      app/
        pages/               # login, registration, profile, etc.
        components/          # domain components and dialogs
        composables/         # domain queries and mutations
        services/            # domain HTTP service
        types/               # domain models
    administration/          # users, roles and permissions
    categories/
    products/
    customers/
    orders/
  shared/types/              # pure types shared by app and Nitro, when needed
  server/                    # server-only Nitro code, when needed
  contracts/                 # local specification and reference OpenAPI
  tests/                     # SSR helpers and E2E flows; unit tests next to code
  docs/fr/  docs/en/
  nuxt.config.ts
  package.json
  yarn.lock
```

For example, `layers/categories/app/pages/categories/index.vue` serves `/categories`,
`layers/categories/app/pages/categories/[id].vue` serves its detail, and
`layers/orders/app/pages/orders/[id].vue` serves an order. Other layers use their own
`app/pages`, `app/components`, `app/composables`, `app/services` and `app/types` as needed.

Layers under `~~/layers/` are automatically registered. Each layer has its own `nuxt.config.ts`
and the Nuxt directories it needs. Domain pages compose feature components; `app/app.vue`
renders `<NuxtLayout><NuxtPage /></NuxtLayout>`. Do not duplicate routes in the root app and
a layer. Domains group types, services, Vue Query composables and dialogs. Components never
call Axios directly.

Nuxt merges layer files by priority: the root application takes precedence, followed by local
layers in their documented order. Use unique page, component and composable names and do not
implicitly rely on alphabetical priority. Use `#layers/<name>` aliases or relative imports for
local code; `~/` and `@/` inside a layer may resolve to the consuming application. Import
services and types outside Nuxt's recognized directories explicitly. Nested composables are
not auto-imported by default: re-export them from a top-level file or configure `imports.dirs`.

Reserve `shared/` for pure code shared by the app and Nitro, without Vue or Nitro runtime
imports. Domains without server routes or shared server code do not need dedicated `server/`
or `shared/` directories. Layers are not security boundaries: the API enforces authorization.

## Working with the REST API

```text
Page Nuxt -> composable Vue Query -> service -> client Axios -> API
                                      |
                              response unwrapped
```

Services return `res.data.data` and contain no navigation or notification logic. Use
`publicApi` without Bearer for public endpoints and `api` for protected endpoints.
Centralize error mapping and network configuration; do not duplicate the same request in
Vue Query and `useFetch`. Query keys include filters; mutations invalidate relevant keys.
Strip empty optional parameters without discarding meaningful values such as `0` or `false`.

### Network configuration

- Define a private server URL in `runtimeConfig`, for example `apiBaseUrl` configured locally
  with `NUXT_API_BASE_URL=http://localhost:8080/api/v1`, and a public browser base `/api/v1`.
  Declare the browser value as `runtimeConfig.public.apiBaseUrl`, configurable with
  `NUXT_PUBLIC_API_BASE_URL`. Private configuration is never serialized into the client payload.
- Configure the Nuxt/Vite development proxy for browser requests and a reverse proxy in
  production; otherwise API calls fail.
- Server-side Axios uses the configured absolute internal URL, not a browser-relative URL.
  Public SSR requests forward neither incoming cookies nor Authorization headers. On the
  client, only protected requests attach the current token.
- Do not accept user-controlled destination URLs or expose an arbitrary proxy. Never log
  tokens, passwords, cookies or sensitive responses.

## Rendering and SSR security

### Rendering modes and hydration

**Rendering** turns Vue components and their data into HTML. With client-side rendering
(CSR), the browser downloads and runs JavaScript before it can build the page content. With
server-side rendering (SSR), the server runs the Vue application for the initial request and
sends HTML containing the rendered content. Nuxt calls its default approach **universal
rendering**: after the server sends HTML, the browser runs the application as well.

That browser step is **hydration**. Vue matches the existing HTML to its components and
attaches event handlers, making buttons, menus and other controls interactive. Once hydrated,
navigation through `<NuxtLink>` normally happens client-side; it does not require a new
server-rendered document for each click. A reload or direct visit starts a new server request.

SSR can make public content visible in the initial response and easier for search engines to
index. It also requires server resources and code that works in both environments. Initial
server and browser output must agree: values based on browser storage, the current time or
randomness can cause a **hydration mismatch**. Read browser-only state after mounting or
isolate browser-only UI, and never rely on `window` or the DOM during server rendering.

**Hybrid rendering** chooses the strategy per route rather than for the whole application.
This tutorial uses:

| Routes | Strategy |
|---|---|
| `/categories`, `/categories/:id`, `/products`, `/products/:id` | SSR with public data, followed by hydration. |
| Auth, dashboard, profile, customers, orders and administration | Client-side rendering (`ssr: false` route rules, including dynamic routes). |

`routeRules` in `nuxt.config.ts` configure server responses for the matching URLs. They do
not replace client-side navigation guards: verify that direct requests, reloads and navigation
from an already hydrated page all respect the intended behavior. Match both list and dynamic
paths, as well as administration aliases.

### Example: a public product detail

1. A visitor opens `/products/42` directly. Nitro receives the request and Nuxt matches the
   product detail page.
2. On the server, the page uses its Vue Query composable and `publicApi` service to obtain
   product 42 from the configured backend. It renders the public result into HTML.
3. Nuxt sends the HTML and a serialized, **public-only** dehydrated query state to the browser.
   The browser can display the HTML while loading the client application.
4. Vue hydrates the page and Vue Query restores the query cache. With an appropriate freshness
   policy, the same data is not fetched again unnecessarily at hydration.
5. Later navigation uses the client router; query keys and cache invalidation still govern
   whether data is fetched or reused. A failed API call produces an error state, not an empty
   successful product.

For a protected route such as `/customers`, the browser instead loads the client-rendered
application, restores and verifies the session, and then sends authenticated requests. The
server must not embed customer data or browser tokens in the initial HTML or payload.

### Vue Query, Nuxt data fetching and state isolation

Nuxt offers `useFetch` and `useAsyncData` for SSR-aware data fetching and payload transfer.
This project uses Vue Query for domain data, so its queries are prefetched on the server and
their cache is dehydrated and restored on the client instead of fetching the same resource
again through a separate Nuxt data-fetching composable.

Category and product reads are public; their management actions require ADMIN. The SSR shell
cannot assume a browser token is available: hydrate session controls on the client without
showing unauthorized actions before verification. The API remains the authority for access.
Test direct navigation and route rules with and without trailing slashes.

Create a **QueryClient per Nuxt application / SSR request** for public data. Prefetch with
Vue Query, dehydrate and hydrate the cache in the browser. Never put a QueryClient, store,
token or user data in a server singleton. Avoid unintended duplicate hydration requests and
test both initial HTML and client navigation. Protected requests run only after client-side
session restoration and verification and must not appear in SSR HTML or payloads.

Isolate customer, order and cart caches by `jti` and clear them on logout or session change.
Prevent late responses from restoring the previous user's data. Test simultaneous sessions
and session replacement during a request. Access `window`, browser storage and the DOM only
on the client. An SSR session using HttpOnly cookies would require a separate design,
including CSRF protection, expiration and server validation.

To verify SSR, inspect the initial `/products/42` HTML response with JavaScript disabled or
an HTTP client and confirm that public product content is present. Then enable JavaScript,
verify interaction and client navigation, and inspect network requests for unwanted duplicate
fetches. Check that protected responses and tokens never appear in the HTML or Nuxt payload.

## Authentication and RBAC

### The access model

- Users have roles such as `ADMIN`; roles have permissions such as `PRODUCT:WRITE`.
- Roles and permissions come from JWT claims, not from `/auth/me`.
- `useAuth`, `useHasRole`, `useHasPermission`, `v-role` and `v-permission` expose access
  checks to components. Nuxt route middleware enforces navigation requirements.

### Session

- Public routes: `/login`, `/register`, `/activate-account`, `/forgot-password` and
  `/reset-password?token=...`. Registration is followed by email and six-digit OTP
  activation; password recovery displays a neutral confirmation.
- Decode `sub`, `jti`, `roles`, `permissions` and `exp` without claiming to verify the
  signature. Reject invalid or expired claims and empty `jti`.
- With “Remember me”, store the access token in `localStorage`; otherwise use
  `sessionStorage`. Browser storage is accessible to JavaScript and exposed to XSS. Never
  store passwords. Do not implement automatic refresh without an explicit design and tests.
- Remember me is selected by default. A tab-scoped session must not delete a persistent
  session shared with other tabs. Signing out suppresses persistent fallback in the current
  tab; reject sign-in with an error if the required tab state cannot be stored safely.
- Restore and verify an existing session with `/auth/me` before displaying protected data.
  Bound this request to 10 seconds. If verification fails, show an error and request a new
  login. On logout, start a bounded server-side revocation request and immediately clear
  local state even if the request fails. Handle storage
  errors and sessions across tabs.
- Nuxt middleware redirects to `/login?returnUrl=...` when required and validates that
  `returnUrl` is a safe local path. Administration pages require `ADMIN`. UI controls
  (`v-role`, `v-permission` and composables) never replace API authorization.
- The profile is available to authenticated users; editing username or email requires
  ADMIN as specified by the API.

### Authorization rules

| Area | Rule |
|---|---|
| Registration, activation, login and password recovery | Public. |
| Categories and products, read | Public. |
| Customers and orders, read | Authenticated. |
| Create, edit and delete controls | ADMIN. |
| Users, roles and permissions | ADMIN middleware; hide administration navigation otherwise. |
| Own profile | Authenticated read; ADMIN-only edit. |

## Error handling

Map HTTP status and `ProblemDetail` to `AppError`: `400` → `VALIDATION`, `401` →
`UNAUTHENTICATED`, `403` → `FORBIDDEN`, `404` → `NOT_FOUND`, `409` → `CONFLICT`,
`422` → `BUSINESS_RULE`, `5xx` → `SERVER`, and network errors → `NETWORK`.

| Case | Behavior |
|---|---|
| `400` | Map `fieldErrors` to fields, display the message and keep the dialog open. |
| Login `401` | Inline message, no redirect. |
| Other `401` | Clear only the session responsible for the request and redirect to login. |
| `403` | Show an explicit notification; do not treat the operation as successful. |
| `404` | Show a not-found state; handle resources deleted during editing. |
| `409` | Show the message, keep the dialog open and offer reload. |
| `422` | Show the business error, retain the row and keep the dialog open when applicable. |
| `5xx` / network | Show a generic message and offer retry. |

Every list and detail handles loading, error with retry, empty and data states.

## Forms

- All form fields use `variant="outlined"`. Use Vuetify `v-form` and field `:rules` for
  runtime validation; Zod schemas provide TypeScript type inference.
- Call `validate()` before submitting, prevent duplicate submissions while a mutation is
  pending, and display server `fieldErrors` on the corresponding fields.
- Apply the documented email, OTP, telephone `^\+?[0-9()\-\s]{7,20}$`, positive price and
  positive integer quantity rules. Keep dialogs open on validation or business errors.
- Reset forms in create mode, pre-fill them in edit mode and close on success. A checkout
  displays the server's `total_amount`; the cart total is only an estimate.

## Design and accessibility

- Preserve the ShopAdmin indigo navigation, app bar, `v-main`, cards, tables, status badges,
  spacing, light/dark theme and responsive layout from the mockup.
- Use `v-navigation-drawer`, `v-app-bar`, `v-main`, `NuxtLink` and `NuxtPage` in layouts;
  row action menus use `v-menu` and `mdi-dots-vertical`.
- Login screens and dialogs follow the same visual reference. All visible UI text is in
  **English**; documentation may be bilingual.
- Provide accessible labels and names, keyboard navigation, focus, contrast, loading states
  and clear action buttons. Verify desktop and mobile layouts.

### Routes

| Route | Screen and access |
|---|---|
| `/` | Dashboard; authenticated. |
| `/login`, `/register`, `/activate-account` | Login, registration and activation; public. |
| `/forgot-password`, `/reset-password` | Password recovery and reset; public. |
| `/profile` | User profile; authenticated. |
| `/admin/users`, `/admin/roles`, `/admin/permissions` | Administration; ADMIN. Preserve `/users`, `/roles`, `/permissions` aliases. |
| `/categories`, `/categories/:id` | List and detail; public reads. |
| `/products`, `/products/:id` | Filterable list and detail; public reads. |
| `/customers`, `/customers/:id`, `/customers/:id/orders` | List, detail and history; authenticated. |
| `/orders`, `/orders/:id` | List and detail; authenticated. |
| Any other route | Not-found page. |

Create, edit and delete controls are ADMIN-only in the UI, even though the contract allows
checkout for any authenticated user. Direct navigation and redirects must work after reload.

## Testing strategy

Each feature is implemented, tested and reviewed before merging.

| Layer | What it verifies |
|---|---|
| Unit / service | Vitest and MSW: JWT, errors, HTTP methods, URLs, Bearer, parameters, bodies and envelopes. |
| Components / composables | Vue Testing Library, Vitest and MSW: states, permissions, forms, mutations and invalidation. |
| SSR | Initial catalog HTML, hydration, duplicate requests and isolation between requests. |
| Browser | Playwright: login, access denial, catalog, orders, responsive layout, navigation and errors. |
| Session | Pinia tests: logout, expiry, empty `jti`, late responses and user changes. |

Place unit and component tests next to their source using `*.spec.ts`; keep end-to-end
scenarios under `tests/`. Use isolated Pinia and QueryClient instances in tests.

Automated tests use MSW or a dedicated test backend. Never mutate shared or production data
for verification. Before merging:

```powershell
yarn lint
yarn typecheck
yarn test
yarn test:e2e
yarn build
```

CI installs from the lockfile and runs the required checks. Compare the screens with the
mockup, including mobile and themes, and report any verification that could not be completed.

## feature/core-architecture

### Tasks

- [ ] Initialize a Nuxt 4 project with the official starter, TypeScript and Yarn Classic; preserve this README and commit the manifest and lockfile.
- [ ] `nuxt.config.ts` -- strict TypeScript, modules, runtime configuration, proxy and route rules.
- [ ] Configure `dev`, `preview`, `lint`, `typecheck`, `test`, `test:e2e` and `build` scripts in `package.json`.
- [ ] `contracts/API_CONTRACT.md` and `contracts/business.openapi.json` -- local contract and downloaded OpenAPI; document discrepancies.
- [ ] `app/types/api.ts` -- `ApiResponse`, `PageResponse`, `ProblemDetail` and `AppError`.
- [ ] `app/utils/jwt.ts` -- decode and validate JWT claims and expiration without signature verification.
- [ ] `app/utils/errorMapper.ts` -- map HTTP errors and `ProblemDetail` to `AppError`.
- [ ] `app/plugins/axios.ts` -- public and authenticated Axios clients, Bearer and error interceptors.
- [ ] `app/plugins/vuetify.ts` -- Vuetify theme, defaults, icons and SSR-compatible setup.
- [ ] `app/plugins/query.ts` -- one QueryClient per Nuxt application/request, dehydration and hydration.
- [ ] Configure Pinia and implement `app/stores/auth.ts` -- session, claims, persistence and access checks.
- [ ] `app/composables/useAuth.ts`, `useHasRole.ts`, `useHasPermission.ts` -- session and reactive access checks.
- [ ] `app/composables/usePagination.ts` -- page, size, sort and page reset when filters change.
- [ ] `app/middleware/` -- authenticated and ADMIN route middleware with safe return URLs.
- [ ] `app/directives/` and a Nuxt plugin -- register SSR-compatible role and permission directives.
- [ ] `app/components/ui/LoadingSpinner.vue`, `ErrorBanner.vue`, `EmptyState.vue`, `PageHeader.vue` and `ConfirmDialog.vue`.
- [ ] `app/layouts/default.vue` -- ShopAdmin navigation drawer, app bar, main content and user menu.
- [ ] `app/layouts/auth.vue`, `app/error.vue`, `app/app.vue` -- auth layout, error page and Nuxt layout/page rendering.
- [ ] `app/pages/index.vue` -- authenticated dashboard route with static KPI cards and recent orders demo data.
- [ ] Apply error mapping to both Axios clients; attach Bearer credentials only to `api`.
- [ ] Configure reusable loading, error and not-found UI for routed screens.
- [ ] Set up Vitest, Vue Testing Library, MSW, Playwright and CI.
- [ ] Tests: JWT, errors, HTTP clients, middleware, directives, shell, SSR/hydration and isolation.

## feature/auth

Depends on `feature/core-architecture`.

### Screens

| Route | Operation | Behavior |
|---|---|---|
| `/login` | `POST /auth/login` | Email and password; inline 401; redirect to safe return URL or `/categories`. |
| `/register` | `POST /auth/register` | Six fields; continue to account activation. |
| `/activate-account` | `POST /auth/activate-account` | Email and six-digit OTP; show 400 errors; success returns to login. |
| `/forgot-password` | `POST /auth/forgot-password` | Email; neutral confirmation. |
| `/reset-password?token=` | `POST /auth/reset-password` | New password and confirmation; token from query; return to login. |
| `/profile` | `GET /auth/me`, `PUT /users/{id}` | Account and JWT access details; ADMIN-only editing. |

### Tasks

- [ ] `layers/auth/nuxt.config.ts` -- register the local auth layer.
- [ ] `layers/auth/app/types/auth.ts` -- authentication request, response and claim types.
- [ ] `layers/auth/app/services/auth.ts` -- login, registration, activation, logout, recovery, reset and current user.
- [ ] `layers/auth/app/composables/useAuthMutations.ts` -- authentication mutation wrappers.
- [ ] `layers/auth/app/pages/login.vue` -- form, inline 401 and safe return URL.
- [ ] `layers/auth/app/pages/register.vue` -- six-field registration and matching passwords.
- [ ] `layers/auth/app/pages/activate-account.vue` -- email and six-digit OTP.
- [ ] `layers/auth/app/pages/forgot-password.vue` and `reset-password.vue` -- recovery and reset forms.
- [ ] `layers/auth/app/pages/profile.vue` -- current user, roles, permissions and ADMIN-only edit.
- [ ] `layers/auth/app/components/EditProfileDialog.vue` -- username/email editing and 422 handling.
- [ ] Complete session restoration, verification, logout and browser storage handling.
- [ ] Display login errors without clearing an unrelated session; read the reset token from the query string.
- [ ] Show neutral password-recovery confirmation and navigate to activation after registration.
- [ ] Tests: login 401, registration errors, OTP, reset, storage, session replacement and protected access.

## feature/rbac

Depends on `feature/auth`. Administration pages use ADMIN middleware.

### Screens

| Route | Behavior |
|---|---|
| `/admin/users` | Paginated users, editing, lock/unlock, deletion and role assignment. |
| `/admin/roles` | Paginated roles, CRUD and permission assignment. |
| `/admin/permissions` | Paginated permissions, creation and deletion. |

### Tasks

All paths below are under `layers/administration/app/`.

- [ ] `types/users.ts`, `services/users.ts` -- user models and list, detail, update, delete, lock, unlock and role assignment.
- [ ] `composables/useUsers.ts`, `useUserMutations.ts` -- user queries and mutations.
- [ ] `pages/admin/users.vue` -- paginated table, ADMIN actions and self-lock prevention.
- [ ] `components/EditUserDialog.vue`, `ManageRolesDialog.vue` -- edit user and submit non-empty role diffs.
- [ ] `types/roles.ts`, `services/roles.ts` -- role models, CRUD and permission assignment.
- [ ] `composables/useRoles.ts`, `useRoleMutations.ts` -- role queries and mutations.
- [ ] `pages/admin/roles.vue` -- role table and CRUD, including 422 errors.
- [ ] `components/RoleFormDialog.vue`, `ManagePermissionsDialog.vue` -- role form and non-empty permission diffs.
- [ ] `types/permissions.ts`, `services/permissions.ts` -- permission models, list, create and delete.
- [ ] `composables/usePermissions.ts`, `usePermissionMutations.ts` -- permission queries and mutations.
- [ ] `pages/admin/permissions.vue`, `components/PermissionFormDialog.vue` -- permission table and form.
- [ ] `layers/administration/nuxt.config.ts` -- configure the layer; preserve `/users`, `/roles` and `/permissions` aliases or redirects.
- [ ] Protect administration routes and actions with ADMIN checks. Prevent locking the current account.
- [ ] Submit a single PATCH containing only added and removed IDs; disable saving an empty diff.
- [ ] Show assigned-role and assigned-permission deletion errors without removing the row.
- [ ] Tests: access, paginated options, PATCH diffs, self-lock prevention and 422 handling.

## feature/categories

Depends on `feature/core-architecture`.

| Operation | Screen / action |
|---|---|
| `GET /categories`, `GET /categories/{id}` | Public list and detail with products. |
| `POST /categories`, `PUT /categories/{id}`, `DELETE /categories/{id}` | ADMIN create, edit and delete with confirmation. |

### Tasks

All paths below are under `layers/categories/`.

- [ ] `nuxt.config.ts` -- register the category layer.
- [ ] `app/types/categories.ts`, `app/services/categories.ts` -- models and public-read/authenticated-write operations.
- [ ] `app/composables/useCategories.ts`, `useCategoryMutations.ts` -- query and mutation wrappers.
- [ ] `app/pages/categories/index.vue` -- paginated table and explicit loading, error and empty states.
- [ ] `app/pages/categories/[id].vue` -- category detail and products table.
- [ ] `app/components/CategoryFormDialog.vue` -- create/edit form and validation.
- [ ] Use `publicApi` for reads and `api` for writes; use kebab action menus and confirm deletion.
- [ ] Keep a category visible and show the backend message if deletion returns 422.
- [ ] Tests: public SSR, list states, validation and 422 deletion refusal.

## feature/products

Depends on `feature/categories`.

| Operation | Screen / action |
|---|---|
| `GET /products`, `GET /products/{id}` | Public filtered list and detail. |
| `POST /products`, `PUT /products/{id}`, `DELETE /products/{id}` | ADMIN create, edit and delete with confirmation. |

### Tasks

All paths below are under `layers/products/`.

- [ ] `nuxt.config.ts` -- register the product layer.
- [ ] `app/types/products.ts`, `app/services/products.ts` -- models and filtered list, detail and CRUD.
- [ ] `app/composables/useProducts.ts`, `useProductMutations.ts` -- queries and mutations.
- [ ] `app/pages/products/index.vue` -- paginated table and category, name and price filters; reset page and omit empty filters.
- [ ] `app/pages/products/[id].vue` -- product information and images.
- [ ] `app/components/ProductFormDialog.vue` -- category selector, positive price and 409 reload handling.
- [ ] Use `publicApi` for reads and `api` for writes; fetch all category options across pages.
- [ ] Format `unit_price` as currency, show images and primary image, and keep the form open on 409.
- [ ] Tests: public SSR, filter parameters, complete category options, validation and conflicts.

## feature/customers

Depends on `feature/auth`.

| Operation | Screen / action |
|---|---|
| `GET /customers`, `GET /customers/{id}` | Authenticated list, search and detail. |
| `GET /customers/{id}/orders` | Paginated customer order history. |
| `POST /customers`, `PUT /customers/{id}`, `DELETE /customers/{id}` | ADMIN create, edit and delete. |

### Tasks

All paths below are under `layers/customers/`.

- [ ] `nuxt.config.ts` -- register the customer layer.
- [ ] `app/types/customers.ts`, `app/services/customers.ts` -- customer models and authenticated operations.
- [ ] `app/composables/useCustomers.ts`, `useCustomerMutations.ts` -- queries and mutations.
- [ ] `app/pages/customers/index.vue` -- paginated list and debounced name search.
- [ ] `app/pages/customers/[id]/index.vue` -- customer information, ordered products and total.
- [ ] `app/pages/customers/[id]/orders.vue` -- paginated order history.
- [ ] `app/components/CustomerFormDialog.vue` -- five-field form, telephone rule and 422 handling.
- [ ] Use `api` for every customer endpoint. Render ordered products as one row per order, keyed by `order_id`.
- [ ] Load history from `/customers/{id}/orders` and keep the form open on duplicate-email 422.
- [ ] Tests: search, duplicate email, repeated product orders, history and session isolation.

## feature/orders

Depends on `feature/products` and `feature/customers`.

| Operation | Screen / action |
|---|---|
| `GET /orders`, `GET /orders/{id}` | Flat paginated list and detail with status, customer, items and `total_amount`. |
| `POST /cart/items`, `POST /orders` | Add to cart and checkout without a request body. |
| `PUT /orders/{id}`, `DELETE /orders/{id}`, `PATCH /orders/{id}/status` | ADMIN edit, delete and status update. |

### Tasks

All paths below are under `layers/orders/`.

- [ ] `nuxt.config.ts` -- register the order layer.
- [ ] `app/types/orders.ts` -- order, item, customer and cart request/response types.
- [ ] `app/services/cart.ts` -- get cart, add/update/remove item and clear cart.
- [ ] `app/services/orders.ts` -- list, detail, bodyless checkout, update, status and delete.
- [ ] `app/composables/useCart.ts`, `useOrders.ts`, `useOrderMutations.ts` -- cart and order queries and mutations.
- [ ] `app/pages/orders/index.vue` -- flat table, page-limited filters and status badges.
- [ ] `app/pages/orders/[id].vue` -- order number, status, customer, items and server total.
- [ ] `app/components/OrderFormDialog.vue` -- cart preview and checkout on create; direct PUT on edit; handle null associations.
- [ ] `app/components/OrderStatusDialog.vue` -- ADMIN status changes.
- [ ] Use `api` for every cart and order endpoint; support adding and removing cart items.
- [ ] Label the cart total as an estimate; show server `total_amount` after checkout and use direct PUT on edit.
- [ ] Fetch all customer and product selector options across pages; validate positive integer quantities.
- [ ] Tests: HTTP methods/bodies, status, cart, total, pagination, authorization and session changes.

## feature/docs

- [ ] Write French guides in `docs/fr/` in one documentation commit.
- [ ] Write English guides in `docs/en/` in a separate documentation commit.
- [ ] Document setup, architecture, feature branches, SSR, sessions, API, design, testing,
      Docker, CI, deployment and limitations; verify links.

## Order of work

1. `feature/core-architecture` → `develop`
2. `feature/auth` → `develop`
3. `feature/rbac` → `develop`
4. `feature/categories` → `develop`
5. `feature/products` → `develop`
6. `feature/customers` → `develop`
7. `feature/orders` → `develop`
8. `feature/docs` → `develop`
9. `develop` → `master` after a green CI.

## Code conventions

- Use `<script setup lang="ts">` and strict TypeScript; no `any` or non-null assertions.
- Pages are smart components using feature composables; presentational components receive
  props and emit events. Components never import Axios, and services contain no UI logic.
- Keep query and mutation wrappers inside their domain layer; models preserve API JSON names.
- Use shared RBAC primitives rather than ad hoc role checks. Apply `variant="outlined"` to
  form fields and keep dialogs open on validation or business errors.
- Add JSDoc to exported functions, composables, store actions and private helpers. Add useful
  pedagogical comments for non-obvious behavior.
- Keep a single source of truth for domain types and place behavior tests next to their code.
- Do not commit directly to `master` or `develop`. Push feature branches and merge them into
  `develop`. After `feature/docs`, open a PR from `develop` to `master`, wait for green CI,
  merge and synchronize local and remote branches.
- For features, use one file per commit and an English Conventional Commit subject such as
  `feat(scope): short summary`, with two or three short paragraphs explaining why. No em
  dash or AI attribution. Documentation commits are grouped by language; inherently linked
  scaffold or installation files such as the manifest and lockfile may be committed together.
- Update the checklist after verification. Preserve existing changes and do not rewrite history.

## Git workflow

Create each feature branch from `develop`, in the documented order. Push it and merge it
back into `develop` after its tests and review. The final pull request targets `master`
from `develop`; merge only after CI passes and synchronize local branches.

Feature commits use an English Conventional Commit subject and a body of two or three short
paragraphs. Commit one file at a time, except for the documented scaffold and documentation
grouping exceptions. Merge commits have no Conventional Commit prefix or body:

```text
Merge 'develop' into feature/<name>
Merge 'feature/<name>' into develop
```

Before merging, run `yarn lint`, `yarn typecheck`, `yarn test`, `yarn test:e2e` and
`yarn build`. Do not commit directly to `develop` or `master`, rewrite history, or use
destructive Git commands without permission.

## Concepts covered

- **Nuxt:** file-based and dynamic routes, layouts, middleware, local layers, plugins,
  auto-imports, runtime configuration and Nitro.
- **Rendering:** SSR, client-side and hybrid rendering, hydration and per-request state isolation.
- **REST:** Axios public and authenticated clients, response envelopes, pagination,
  query parameters and error mapping.
- **Authentication and RBAC:** JWT claims, browser session storage, Pinia, protected routes,
  role/permission checks and server-side authorization.
- **Server state:** Vue Query queries, mutations, query keys, cache invalidation and SSR hydration
  for public catalog data.
- **Forms:** Vuetify validation, Zod, field errors and conflict handling.
- **Testing:** Vitest, Vue Testing Library and MSW for services, composables and components;
  SSR checks and Playwright browser flows.

## Deployment and limitations

SSR requires a Nuxt/Nitro server, not just static hosting. The Node build produces
`.output/server/index.mjs`; configure environment variables, HTTPS termination and an API
reverse proxy for the target environment. Do not expose private URLs or secrets in
`runtimeConfig.public`.

Dashboard metrics are limited to data exposed by the API; order filters cover only the loaded
page. Totals and authorization are determined by the backend. Tolerance for null order
associations reflects observed behavior and should be reassessed if the official contract changes.

Official documentation: [Nuxt introduction](https://nuxt.com/docs/4.x/getting-started/introduction),
[Nuxt routing and middleware](https://nuxt.com/docs/4.x/getting-started/routing),
[Nuxt rendering](https://nuxt.com/docs/4.x/guide/concepts/rendering),
[Nuxt data fetching](https://nuxt.com/docs/4.x/getting-started/data-fetching),
[Nuxt layers](https://nuxt.com/docs/4.x/getting-started/layers),
[composable auto-imports](https://nuxt.com/docs/4.x/directory-structure/app/composables),
[shared app and Nitro code](https://nuxt.com/docs/4.x/directory-structure/shared),
[Vue Query SSR](https://tanstack.com/query/latest/docs/framework/vue/guides/ssr) and
[Nuxt deployment](https://nuxt.com/docs/4.x/getting-started/deployment).

## Troubleshooting

| Symptom | Check |
|---|---|
| Browser API requests fail | Confirm the backend is running and the development proxy or production reverse proxy forwards `/api/v1`. |
| SSR catalog requests fail | Check the private server API URL and server-to-backend connectivity; a browser-relative URL is not sufficient. |
| Login redirects or protected data is missing | Check token expiry and session restoration in the browser; do not log the token itself. |
| Hydration warning or `window is not defined` | Keep browser-only storage and DOM access out of SSR and ensure initial server and client markup match. |
| A selector omits entries | Verify that every page is loaded and that errors are visible rather than treated as empty results. |
| Changes do not appear after a save | Check the mutation result and invalidation of the relevant Vue Query key. |
