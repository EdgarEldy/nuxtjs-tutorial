# Conventions de code

[English version](../en/03-conventions.md)

- `<script setup lang="ts">` et TypeScript strict partout ; ni `any` ni assertion non-null.
- Les services ne contiennent aucune logique d'interface ni de navigation ; les composants
  n'importent jamais Axios directement.
- Validation par schémas Zod (inférence de types) et règles `:rules` de Vuetify sur les champs
  `variant="outlined"` ; les boîtes de dialogue restent ouvertes en cas d'erreur de validation
  ou métier.
- Les noms de champs de l'API sont préservés tels quels, y compris en snake_case
  (`unit_price`, `role_name`, `total_amount`).

## Mapping des erreurs

| Statut HTTP | `AppError.kind` |
|---|---|
| 400 | `VALIDATION` |
| 401 | `UNAUTHENTICATED` |
| 403 | `FORBIDDEN` |
| 404 | `NOT_FOUND` |
| 409 | `CONFLICT` |
| 422 | `BUSINESS_RULE` |
| 5xx | `SERVER` |
| réseau | `NETWORK` |

## Pagination

L'API utilise une pagination zéro-indexée (`page` commence à 0) dans `PageResponse`. Les
composants d'affichage Vuetify utilisant une pagination à partir de 1 doivent convertir
l'index à l'affichage, sans jamais modifier la valeur envoyée à l'API.

Voir aussi : [02-architecture.md](./02-architecture.md).
