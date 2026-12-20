# Produits

[English version](../en/06-products.md)

- `GET /products` (liste filtrable, rendue en SSR) et `GET /products/{id}` sont publiques via
  `publicApi`. Les filtres `categoryId`, `productName`, `minPrice`, `maxPrice` réinitialisent
  la page courante et omettent les valeurs vides.
- Le sélecteur de catégorie charge l'intégralité des pages d'options disponibles, sans
  tronquer silencieusement la liste.
- Création, modification et suppression exigent ADMIN et utilisent `api`.
- Une modification concurrente (`PUT /products/{id}`) peut renvoyer `409` : le formulaire reste
  ouvert, le message serveur est affiché et un rechargement est proposé avant de réessayer.

Voir aussi : [05-categories.md](./05-categories.md), [08-orders.md](./08-orders.md).
