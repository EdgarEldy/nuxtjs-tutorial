# Clients

[English version](../en/07-customers.md)

- `GET /customers` (liste avec recherche par nom, avec anti-rebond) et `GET /customers/{id}`
  exigent une session authentifiée et utilisent `api` ; aucune lecture n'est publique ici.
- Le détail affiche une ligne par commande (`order_id`), et non par produit distinct : un même
  produit commandé deux fois apparaît sur deux lignes avec son propre total.
- `GET /customers/{id}/orders` fournit l'historique de commandes paginé, affiché séparément.
- Création, modification et suppression exigent ADMIN. La création ou modification avec un
  e-mail déjà utilisé renvoie `422` ; la ligne et le formulaire sont conservés avec le message
  serveur.

Voir aussi : [08-orders.md](./08-orders.md), [04-core-and-auth.md](./04-core-and-auth.md).
