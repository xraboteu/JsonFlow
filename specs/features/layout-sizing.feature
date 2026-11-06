Feature: Dynamic Node Sizing
  En tant que consommateur de layout
  Je veux des dimensions variables sans chevauchement
  Afin d'afficher de grands nœuds (ex. entités relationnelles)

  Scenario: Nœuds de dimensions différentes sans chevauchement
    Given des nœuds avec width/height explicites distincts
    When je calcule le layout
    Then aucun rectangle de nœud ne chevauche un autre
    And les dimensions fournies sont respectées

  Scenario: Dimensions mesurées injectées
    Given des measuredSizes fournis au layout pour certains nœuds
    When je calcule le layout
    Then ces dimensions remplacent les défauts sans dépendre du DOM dans Core

  Scenario: Espacement configurable
    Given un gap et padding personnalisés
    When je calcule le layout
    Then l'espacement entre nœuds voisins respecte au moins le gap configuré
