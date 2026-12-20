# Architecture

[English version](../en/02-architecture.md)

## Couches locales

Chaque domaine (`auth`, `administration`, `categories`, `products`, `customers`, `orders`)
est une couche Nuxt locale sous `layers/<domaine>/`, avec son propre `nuxt.config.ts` et ses
répertoires `app/pages`, `app/components`, `app/composables`, `app/services`, `app/types`.
Nuxt fusionne les couches avec l'application racine, qui a priorité. Le routage reste basé
sur les fichiers : un fichier de page détermine son URL, sans table de routes séparée.

## Flux d'une requête

```text
Page Nuxt -> composable Vue Query -> service -> client Axios -> API
```

Un service retourne `res.data.data` (dépaquetage de `ApiResponse<T>` ou `PageResponse<T>`)
et ne contient ni navigation ni notification. Les composables Vue Query exposent les requêtes
et mutations aux pages ; les composants n'appellent jamais Axios directement.

## Clients HTTP

Deux clients Axios coexistent : `publicApi`, sans en-tête `Authorization`, pour les lectures
publiques de catégories et produits, et `api`, qui attache le jeton `Bearer` courant, pour
tout le reste. Les erreurs des deux clients sont normalisées en `AppError` par un mappeur
central.

## QueryClient et SSR

Un `QueryClient` est créé par application Nuxt / par requête serveur, jamais dans un singleton
partagé. Pendant le rendu serveur, seules les requêtes publiques explicitement marquées sont
déshydratées dans le payload Nuxt ; le navigateur les réhydrate sans nouvelle requête inutile.
Les requêtes protégées ne s'exécutent qu'après restauration et vérification de la session côté
client, et n'apparaissent jamais dans le HTML ou le payload initial.

## Isolation par session

Les caches liés à un client, une commande ou un panier sont isolés par `jti` (identifiant du
jeton JWT). Un changement de session annule et retire les requêtes privées en cours pour
empêcher une réponse tardive d'afficher les données de l'utilisateur précédent.

Voir aussi : [03-conventions.md](./03-conventions.md), [04-core-and-auth.md](./04-core-and-auth.md).
