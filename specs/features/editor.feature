Feature: Éditeur graphique interactif
  En tant qu'utilisateur de JsonFlow
  Je veux manipuler le diagramme directement dans le SVG
  Afin de placer les nœuds sans quitter le document JSON

  Le document source n'est jamais muté. Les positions validées sont un nouveau
  document, ou une carte de coordonnées absolues. Le zoom ne relance pas le layout.

  Scenario: Déplacer un nœud
    Given un diagramme affiché
    When je fais glisser un nœud
    Then ses coordonnées absolues changent
    And les arêtes incidentes suivent le nœud
    And le document JSON passé en entrée reste intact

  Scenario: Déplacer une sélection multiple
    Given plusieurs nœuds sélectionnés
    When je fais glisser l'un d'eux
    Then tous les nœuds sélectionnés subissent le même décalage

  Scenario: Sélection simple et additive
    Given un diagramme affiché
    When je clique un nœud
    Then il devient la seule sélection
    When je clique un autre nœud avec Ctrl ou Cmd
    Then il est ajouté ou retiré sans effacer le reste

  Scenario: Sélection rectangulaire
    Given un diagramme affiché
    When je fais glisser le fond avec Shift
    Then les nœuds qui coupent le rectangle sont sélectionnés

  Scenario: Zoom et panoramique
    Given un diagramme affiché
    When je tourne la molette au-dessus du canvas
    Then l'échelle change entre minZoom et maxZoom autour du pointeur
    When je fais glisser le fond
    Then la translation du viewport suit le pointeur
    And fitView puis resetView restaurent une vue connue

  Scenario: Annuler et rétablir
    Given un déplacement validé
    When j'annule
    Then les positions précédentes reviennent
    When je rétablis
    Then le déplacement est réappliqué

  Scenario: Lecture seule
    Given readOnly
    When je tente de faire glisser un nœud ou de le pousser au clavier
    Then les positions ne changent pas
    And la sélection, le zoom et le panoramique restent disponibles

  Scenario: Positions persistantes
    Given un déplacement validé
    When l'hôte réinjecte les coordonnées dans le document
    Then un nouveau rendu sans état interne retrouve les mêmes positions

  Scenario: Grille et accrochage
    Given showGrid et snapToGrid
    When je déplace un nœud
    Then la grille est dessinée
    And le nœud déplacé s'aligne sur le pas

  Scenario: Clavier
    Given le diagramme focusé et un nœud sélectionné
    When j'appuie sur une flèche
    Then la sélection se déplace
    When j'appuie sur Ctrl+Z ou Cmd+Z
    Then le dernier déplacement est annulé
    And Échap efface la sélection
    And + et - changent le zoom
