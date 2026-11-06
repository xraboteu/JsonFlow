Feature: Ports génériques
  En tant que développeur d'applications de diagrammes
  Je veux attacher des relations à des ports explicites
  Afin de contrôler les points d'ancrage sans concepts métier SQL

  Scenario: Validation de ports valides
    Given un nœud avec des ports left/right et une arête référençant ces ports
    When je valide le diagramme
    Then la validation réussit

  Scenario: Rejet d'un port inexistant
    Given une arête avec fromPort référencant un id inconnu sur le nœud source
    When je valide le diagramme
    Then une JsonFlowValidationError est levée mentionnant le port

  Scenario: Relation reliant deux ports précis
    Given deux nœuds avec ports et une arête fromPort/toPort
    When je calcule le layout
    Then le premier point de l'arête coïncide avec le port source
    And le dernier point coïncide avec le port cible

  Scenario: Plusieurs relations sur un même port
    Given deux arêtes partageant le même fromPort
    When je calcule le layout
    Then les deux arêtes démarrent au même point de port
    And restent distinctes via leurs ids

  Scenario: Ports optionnels pour compatibilité
    Given une arête sans fromPort ni toPort
    When je calcule le layout
    Then l'arête s'attache aux bords ou centres des nœuds de façon déterministe
