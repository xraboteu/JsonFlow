Feature: Édition interactive des connexions
  En tant qu'utilisateur de JsonFlow
  Je veux créer, déplacer et supprimer les liens entre les ports
  Afin de modifier le graphe sans sortir du document JSON

  Le document reçu dans `data` n'est jamais muté. L'hôte synchronise son modèle
  sur l'événement `graphchange`. Les règles métier arrivent par `connectionRules`
  et ne sont pas codées dans JsonFlow.

  Scenario: Ports sur les quatre côtés
    Given un nœud avec des ports top, right, bottom et left
    When le diagramme est affiché
    Then chaque port est dessiné sur le côté demandé
    And son kind est exposé pour l'entrée, la sortie ou les deux sens

  Scenario: Créer une connexion
    Given deux ports compatibles
    When je glisse du port source vers le port cible
    Then une arête orientée relie ces ports
    And un événement edgecreate puis graphchange est émis
    And le document d'entrée reste intact

  Scenario: Prévisualiser le lien
    Given un glisser commencé sur un port
    When le pointeur se déplace
    Then un trait de prévisualisation suit le pointeur
    And le trait indique si le port survolé est acceptable

  Scenario: Refuser une connexion invalide
    Given un port cible incompatible, un doublon, ou une règle hôte qui refuse
    When je relâche le pointeur sur cette cible
    Then aucune arête n'est ajoutée
    And un événement connectionreject décrit la cause

  Scenario: Nœud ou port inexistant
    Given une demande de connexion vers un id absent
    When la validation s'exécute
    Then la connexion est refusée
    And le graphe ne change pas

  Scenario: Connexions multiples et doublons
    Given la politique par défaut
    When je relie deux paires de ports différentes entre les mêmes nœuds
    Then les deux arêtes coexistent
    When je reproduis exactement la même paire de ports
    Then le doublon est refusé

  Scenario: Cycles configurables
    Given un chemin orienté déjà présent
    When allowCycles est faux et que le nouveau lien fermerait un cycle
    Then la connexion est refusée
    When allowCycles reste à sa valeur par défaut
    Then le cycle est accepté

  Scenario: Supprimer une connexion
    Given une arête sélectionnée
    When j'appuie sur Suppr ou Retour arrière
    Then l'arête disparaît
    And un événement edgedelete puis graphchange est émis

  Scenario: Reconnecter une extrémité
    Given une arête et un autre port compatible
    When je glisse la poignée de cette extrémité vers ce port
    Then seule cette extrémité change
    And un événement edgereconnect est émis

  Scenario: Annuler et rétablir
    Given une connexion puis un déplacement, ou une suppression
    When j'annule
    Then l'opération la plus récente est retirée
    When je rétablis
    Then elle est réappliquée
    And l'hôte peut rejouer le document reçu dans graphchange

  Scenario: Les liens suivent les nœuds
    Given une arête ancrée à des ports
    When je déplace un nœud
    Then le tracé de l'arête est recalculé

  Scenario: Style et orientation
    Given une arête avec un style de trait, ou une connexion non orientée
    When le diagramme est affiché
    Then le trait utilise ce style
    And une connexion non orientée n'a pas de flèche

  Scenario: Lecture seule
    Given readOnly
    When je tente de créer ou de supprimer une connexion
    Then le graphe des arêtes ne change pas
