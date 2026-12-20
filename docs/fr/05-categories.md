# Catégories

[English version](../en/05-categories.md)

- `GET /categories` (liste, rendue en SSR) et `GET /categories/{id}` (détail avec produits)
  sont publiques et utilisent `publicApi`.
- Création, modification et suppression (`POST`, `PUT`, `DELETE /categories/{id}`) exigent le
  rôle ADMIN et utilisent `api`.
- Une suppression refusée par le serveur avec un statut `422` (catégorie encore liée à des
  produits) conserve la ligne affichée et montre le message du serveur ; elle n'est jamais
  traitée comme un succès silencieux.
- Les pages liste et détail affichent explicitement les états de chargement, d'erreur, vide et
  de données.

Voir aussi : [06-products.md](./06-products.md), [03-conventions.md](./03-conventions.md).
