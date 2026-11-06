Feature: Cycles, auto-relations et multi-arêtes
  En tant que moteur de layout
  Je veux gérer graphes cycliques, autoréférences et multi-relations
  Afin de produire un résultat déterministe sans boucle infinie

  Scenario: Auto-relation
    Given une arête from=to sur le même nœud
    When je calcule le layout
    Then l'arête possède une boucle extérieure avec au moins 4 points
    And le nœud n'est pas déplacé hors bornes

  Scenario: Plusieurs relations entre deux nœuds
    Given deux arêtes distinctes entre A et B
    When je calcule le layout
    Then les chemins sont distincts (offsets différents)
    And les deux arêtes conservent leurs ids

  Scenario: Graphe cyclique
    Given un cycle A→B→C→A
    When je calcule le layout
    Then le layout termine
    And aucun nœud ne chevauche un autre
    And le résultat est déterministe sur deux appels

  Scenario: Graphe déconnecté
    Given deux composantes sans arête entre elles
    When je calcule le layout
    Then tous les nœuds sont positionnés
    And aucun chevauchement n'existe

  Scenario: Diagramme vide
    Given un diagramme avec nodes=[] et edges=[]
    When je valide et layout
    Then la validation réussit
    And width et height sont positifs ou nuls de façon déterministe
