Feature: Compatibilité ascendante v0.1.2
  En tant que consommateur de JsonFlowJS 0.1.2
  Je veux que mes diagrammes valides continuent de fonctionner en 0.2.0
  Afin de migrer sans breaking change silencieux

  Scenario: Chargement d'un diagramme v0.1.2
    Given un diagramme valide au format v0.1.2 avec direction LR, nœuds typés et arêtes labellisées
    When je valide et calcule le layout
    Then la validation réussit
    And chaque nœud possède des coordonnées x,y et des dimensions width,height
    And chaque arête possède au moins deux points

  Scenario: API publique historique préservée
    Given les exports publics de @jsonflowjs/core
    Then Diagram, DiagramNode, DiagramEdge, validateDiagram et layoutDiagram sont disponibles

  Scenario: Rendu React historique
    Given un diagramme v0.1.2
    When je rends <JsonFlow data={diagram} />
    Then un SVG accessible est produit avec les labels des nœuds
