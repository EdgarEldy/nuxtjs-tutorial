# Panier et commandes

[English version](../en/08-orders.md)

- Toutes les routes panier et commandes exigent une session authentifiée et utilisent `api`.
- Le panier (`GET /cart`, `POST /cart/items`, `PATCH /cart/items/{itemId}`,
  `DELETE /cart/items/{itemId}`, `DELETE /cart`) permet d'ajouter, modifier et retirer des
  articles. Son total affiché n'est qu'une **estimation**, clairement annoncée comme telle.
- La création d'une commande ajoute d'abord des articles au panier, puis appelle
  `POST /orders` **sans corps de requête** ; le `total_amount` retourné par le serveur, affiché
  après validation, fait foi.
- La modification d'une commande existante passe directement par `PUT /orders/{id}` avec
  `{ customer_id, product_id, quantity }`, sans repasser par le panier.
- `customer` et `product` peuvent être `null` dans une réponse de commande ; l'interface les
  affiche comme absents sans planter, et permet de sélectionner une référence manquante à
  l'édition.
- `GET /orders` ne documente aucun filtre serveur par client, produit ou statut ; les filtres
  de l'écran ne s'appliquent qu'à la page chargée et sont étiquetés en conséquence. Le compte
  affiché reste celui renvoyé par le serveur.
- Le changement de statut (`PATCH /orders/{id}/status`) et la suppression exigent ADMIN.

Voir aussi : [07-customers.md](./07-customers.md), [06-products.md](./06-products.md).
