# Tableau de bord

[English version](../en/09-dashboard.md)

La page `/` (créée dans `feature/core-architecture`) affiche des cartes d'indicateurs clés et
un tableau de commandes récentes. **Ces données sont statiques et fictives** : elles ne
proviennent d'aucun appel à l'API et ne doivent en aucun cas être prises pour des chiffres
réels de l'activité. Un bandeau d'information visible sur l'écran rappelle explicitement qu'il
s'agit de données de démonstration.

Ce choix de périmètre est délibéré : l'API documentée dans ce projet n'expose pas d'opération
de statistiques agrégées (chiffre d'affaires, nombre de commandes dans le temps, etc.) ; inventer
un tel endpoint sortirait du contrat backend. Si une évolution future de l'API exposait de
telles métriques, cette page serait le point naturel pour les y relier.

Voir aussi : [08-orders.md](./08-orders.md), [01-overview.md](./01-overview.md).
