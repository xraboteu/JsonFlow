Feature: Modèle de graphe générique
  En tant qu'hôte qui réutilise JsonFlowJS
  Je veux un document JSON stable, validé et indépendant du métier
  Afin de persister des graphes Terraform, relationnels ou autres sans coupler le moteur

  Scenario: Schéma v0.1.2 inchangé
    Given le diagramme d'architecture v0.1.2 sans ports, sans data et sans positions
    When je valide, je normalise et je calcule le layout automatique
    Then la validation réussit
    And les nœuds restent aux coordonnées de référence api (32,32), queue (252,32), worker (472,32), db (692,32)
    And les arêtes sans id reçoivent e0, e1 et e2

  Scenario: Identifiants de connexions stables
    Given une arête sans id et une arête dont l'id explicite est e0
    When je normalise le document
    Then l'id explicite est conservé
    And l'id généré est unique
    And deux arêtes avec le même id explicite sont rejetées

  Scenario: Ports d'entrée et de sortie
    Given un port output et un port input
    When une arête orientée relie la sortie à l'entrée
    Then le document est valide
    And une arête orientée qui part d'un port input est rejetée
    And une arête orientée qui arrive sur un port output est rejetée
    And un port sans kind reste valide

  Scenario: Connexion non orientée
    Given une arête directed false
    When je valide le document et que je le rends
    Then la validation réussit même si les kinds de ports ne forment pas un flux
    And le chemin SVG n'a pas de flèche
    And une arête sans directed reste orientée et garde sa flèche

  Scenario: Positions explicites
    Given deux nœuds avec x et y finis
    When je calcule le layout
    Then ces coordonnées sont conservées
    And un nœud sans position est placé sans recouvrir les nœuds épinglés
    And une position partielle, non finie, ou une dimension non positive est rejetée

  Scenario: Métadonnées génériques
    Given data sur le document, sur un nœud et sur une arête
    When je sérialise puis je désérialise
    Then les objets data sont conservés et ne sont pas interprétés
    And data qui n'est pas un objet simple est rejeté

  Scenario: Groupes et sous-graphes
    Given des groupes imbriqués et un nœud qui référence un groupe
    When je calcule le layout
    Then le cadre du groupe contient le nœud
    And le cadre du parent contient le cadre de l'enfant
    And un node.group sans tableau groups reste une étiquette opaque valide
    And un groupe inconnu, un cycle de parentId ou un sous-graphe invalide est rejeté
    And le sous-graphe survit à un cycle parse puis export

  Scenario: Désérialisation et graphe invalide
    Given une chaîne JSON de diagramme
    When j'appelle parseDiagram
    Then j'obtiens le document normalisé
    And un JSON syntaxiquement invalide, un document qui n'est pas un objet, ou une référence de nœud inconnue lève JsonFlowValidationError
