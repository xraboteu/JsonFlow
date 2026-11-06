Feature: Export JSON et SVG
  En tant que développeur
  Je veux exporter un diagramme normalisé et un SVG autonome
  Afin de persister ou partager le résultat sans scripts externes

  Scenario: Export JSON
    Given un diagramme layouté avec ports et data opaque
    When j'exporte en JSON via exportDiagramJson
    Then le JSON est du Diagram normalisé sérialisable
    And les ports et data sont conservés

  Scenario: Export SVG
    Given un JsonFlow rendu
    When j'appelle exportSvg
    Then une chaîne SVG autonome est produite
    And elle ne contient ni script ni ressource externe dangereuse
