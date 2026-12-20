# Core, authentication and RBAC

[Version française](../fr/04-core-and-auth.md)

## Authentication flows

`/register` creates a disabled account and emails a six-digit OTP; `/activate-account`
activates it. `/login` displays a 401 inline on the form, with no redirect.
`/forgot-password` returns a neutral confirmation; `/reset-password?token=...` reads the token
from the query string.

## Token and session

JWT claims (`sub`, `jti`, `roles`, `permissions`, `exp`) are decoded client-side without
signature verification; a token that is invalid, expired or has an empty `jti` is rejected.
With "Remember me" (checked by default), the access token is stored in `localStorage`;
otherwise in `sessionStorage`. Browser storage stays exposed to XSS; passwords are never
stored there.

On load, an existing session is restored and verified through `GET /auth/me` (bounded to 10
seconds) before any protected data is shown. `logout` starts a bounded server-side revocation
request and clears local state immediately, even if that request fails.

## Route middleware

The `authenticated` middleware redirects to `/login?returnUrl=...` (validating that
`returnUrl` is a safe local path); the `admin` middleware requires the `ADMIN` role. The
`v-role` and `v-permission` directives and the `useHasRole`/`useHasPermission` composables
hide controls in the UI but never replace API-side authorization.

## RBAC

User, role and permission administration lives under `/admin/*` (ADMIN required). Role and
permission assignments use a single `PATCH` request with an `{ add, remove }` diff; an empty
diff is refused in the UI. An administrator cannot lock their own account (the lock button is
disabled; the server also returns 422 as a safeguard). Deleting a role or permission still
assigned returns 422 and the row is retained.

See also: [02-architecture.md](./02-architecture.md), [03-conventions.md](./03-conventions.md).
