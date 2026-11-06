Feature: Performance layout et validation
  En tant que mainteneur
  Je veux mesurer validation, layout et routage sur 100 et 500 nœuds
  Afin de fixer des budgets réalistes sans mélanger aux tests fonctionnels

  Scenario: 100 nœuds
    Given un diagramme généré de 100 nœuds et ~120 arêtes
    When je valide et layout
    Then les opérations terminent sous le budget mesuré (baseline documentée)

  Scenario: 500 nœuds
    Given un diagramme généré de 500 nœuds et ~600 arêtes
    When je valide et layout
    Then les opérations terminent sous le budget mesuré (baseline documentée)
    And aucun chevauchement de nœuds n'est détecté sur un échantillon
