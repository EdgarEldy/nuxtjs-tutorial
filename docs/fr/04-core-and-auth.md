# Cœur applicatif, authentification et RBAC

[English version](../en/04-core-and-auth.md)

## Flux d'authentification

`/register` crée un compte désactivé et envoie un code OTP à six chiffres ; `/activate-account`
l'active. `/login` affiche l'erreur 401 directement dans le formulaire, sans redirection.
`/forgot-password` renvoie une confirmation neutre ; `/reset-password?token=...` lit le jeton
dans la query string.

## Jeton et session

Les claims JWT (`sub`, `jti`, `roles`, `permissions`, `exp`) sont décodées côté client sans
vérification de signature ; un jeton invalide, expiré ou avec un `jti` vide est rejeté. Avec
« Se souvenir de moi » (coché par défaut), le jeton d'accès est stocké dans `localStorage` ;
sinon dans `sessionStorage`. Le stockage navigateur reste exposé au XSS ; aucun mot de passe
n'y est jamais stocké.

Au chargement, la session existante est restaurée et vérifiée via `GET /auth/me` (délai borné
à 10 secondes) avant d'afficher toute donnée protégée. `logout` lance une révocation serveur
bornée et efface immédiatement l'état local, même si la requête échoue.

## Middleware de route

Le middleware `authenticated` redirige vers `/login?returnUrl=...` (avec validation que
`returnUrl` est un chemin local sûr) ; le middleware `admin` exige le rôle `ADMIN`. Les
directives `v-role` et `v-permission` et les composables `useHasRole`/`useHasPermission`
masquent des contrôles dans l'interface mais ne remplacent jamais l'autorisation côté API.

## RBAC

Administration des utilisateurs, rôles et permissions sous `/admin/*` (ADMIN requis).
Les affectations rôle/permission utilisent une seule requête `PATCH` avec un diff
`{ add, remove }` ; un diff vide est refusé côté interface. Un administrateur ne peut pas
verrouiller son propre compte (bouton désactivé, 422 côté serveur en sécurité). La suppression
d'un rôle ou d'une permission encore assignée renvoie 422 et la ligne est conservée.

Voir aussi : [02-architecture.md](./02-architecture.md), [03-conventions.md](./03-conventions.md).
