# Setup

[Version française](../fr/00-setup.md)

## Prerequisites

- Node.js 24 and Yarn Classic 1.
- A reachable backend, for example at `http://localhost:8080`.

## Install and run

```bash
yarn install --frozen-lockfile
yarn dev
```

Open `http://localhost:3000`.

## Configuration

Create `.env` at the application root:

```dotenv
NUXT_API_BASE_URL=http://localhost:8080/api/v1
NUXT_PUBLIC_API_BASE_URL=/api/v1
```

`NUXT_API_BASE_URL` is the private server-side URL used for public SSR requests.
`NUXT_PUBLIC_API_BASE_URL` is the relative base called by the browser; the development proxy
forwards `/api/v1` to the backend. Restart `yarn dev` after any configuration change.

## Validation before merging

```bash
yarn lint
yarn typecheck
yarn test
yarn test:e2e
yarn build
```

See also: [02-architecture.md](./02-architecture.md), [01-overview.md](./01-overview.md).
