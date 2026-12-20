# Installation

[English version](../en/00-setup.md)

## Prérequis

- Node.js 24 et Yarn Classic 1.
- Un backend accessible, par exemple sur `http://localhost:8080`.

## Installation et lancement

```bash
yarn install --frozen-lockfile
yarn dev
```

Ouvrir `http://localhost:3000`.

## Configuration

Créer un fichier `.env` à la racine :

```dotenv
NUXT_API_BASE_URL=http://localhost:8080/api/v1
NUXT_PUBLIC_API_BASE_URL=/api/v1
```

`NUXT_API_BASE_URL` est l'URL privée côté serveur utilisée pour les requêtes SSR publiques.
`NUXT_PUBLIC_API_BASE_URL` est la base relative appelée par le navigateur ; le proxy de
développement redirige `/api/v1` vers le backend. Redémarrer `yarn dev` après toute
modification de la configuration.

## Validation avant fusion

```bash
yarn lint
yarn typecheck
yarn test
yarn test:e2e
yarn build
```

Voir aussi : [02-architecture.md](./02-architecture.md), [01-overview.md](./01-overview.md).
