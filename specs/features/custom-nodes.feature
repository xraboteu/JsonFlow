Feature: Custom Nodes
  En tant que développeur React
  Je veux fournir des renderers de nœuds par type
  Afin d'afficher du contenu métier opaque sans polluer Core

  Scenario: Rendu d'un custom node
    Given un diagramme avec un nœud type "entity" et data opaque
    And un registre nodeRenderers.entity
    When je rends JsonFlow
    Then le renderer personnalisé est invoqué avec id, label, data, dimensions et état de sélection

  Scenario: Données métier non interprétées par Core
    Given un nœud avec data.fields et data.keys
    When je valide et layout le diagramme
    Then Core conserve data sans l'interpréter
    And aucune API Table/ForeignKey n'existe dans Core

  Scenario: Les renderers React ne sont pas sérialisés
    Given un diagramme exporté en JSON
    Then le JSON ne contient aucune fonction de rendu
