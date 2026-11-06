Feature: Zoom, Pan, Fit View, Sélection
  En tant qu'utilisateur du renderer React
  Je veux naviguer et sélectionner sans muter le JSON source
  Afin d'explorer des diagrammes complexes

  Scenario: Zoom avant/arrière
    Given un JsonFlow rendu
    When j'appelle zoomIn puis zoomOut via l'API viewport
    Then l'échelle change dans les limites configurées
    And le layout n'est pas recalculé

  Scenario: Pan
    Given un JsonFlow rendu
    When je pans de (dx, dy)
    Then la translation du viewport reflète le déplacement

  Scenario: Fit View
    Given un diagramme plus grand que le viewport
    When j'appelle fitView
    Then le contenu est mis à l'échelle pour tenir dans le viewport

  Scenario: Reset View
    Given un viewport transformé
    When j'appelle resetView
    Then scale=1 et translation=(0,0) ou valeurs initiales documentées

  Scenario: Sélection contrôlée
    Given selectedNodeId et onSelectionChange fournis
    When je clique un nœud
    Then onSelectionChange est appelé avec l'id
    And le JSON data initial n'est pas muté

  Scenario: Surbrillance des relations
    Given un nœud sélectionné avec des arêtes incidentes
    When le diagramme est rendu
    Then les arêtes associées portent un état highlighted

  Scenario: Clic sur fond vide
    Given une sélection active
    When je clique le fond
    Then la sélection est effacée (mode non contrôlé) ou notifiée null

  Scenario: Navigation clavier de base
    Given le conteneur JsonFlow focusable
    When j'appuie sur Escape
    Then la sélection est effacée
    When j'appuie sur + / -
    Then le zoom change
