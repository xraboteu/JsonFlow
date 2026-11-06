Feature: Thèmes
  En tant qu'utilisateur
  Je veux changer de thème sans recalculer le layout
  Afin d'adapter le rendu light/dark/custom

  Scenario: Changement de thème
    Given un JsonFlow avec lightTheme
    When je passe darkTheme
    Then les couleurs de fond et traits changent
    And les positions des nœuds restent identiques
