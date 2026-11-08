# Ports et relations

## Ports

```json
{
  "id": "entity-a",
  "label": "Entity A",
  "type": "entity",
  "ports": [
    { "id": "output-1", "side": "right", "position": 0.5 },
    { "id": "input-1", "side": "left", "position": 0.5 }
  ]
}
```

- `side` : `top` | `right` | `bottom` | `left`
- `position` : `[0, 1]` le long du côté (défaut `0.5`)
- `kind` optionnel : `input` | `output` | `bidirectional`. Sans `kind`, le port reste purement géométrique.
- Ids uniques **par nœud**
- Optionnels : sans ports, l’attache est déterministe sur le côté face à la cible

Une arête orientée (`directed` absent ou `true`) peut partir d’un port `output` ou `bidirectional` et arriver sur un port `input` ou `bidirectional`. Une arête `directed: false` ne porte pas de flèche et n’impose pas ce sens.

## Relations

```json
{
  "id": "relation-1",
  "from": "entity-a",
  "fromPort": "output-1",
  "to": "entity-b",
  "toPort": "input-1",
  "label": "1:N"
}
```

Un `fromPort` / `toPort` inconnu fait échouer `validateDiagram` (`JsonFlowValidationError`).

`type` est un nom optionnel sur le port. Core ne l'interprète pas. La création interactive, la politique (`allowCycles`, doublons, types) et les règles de l'hôte sont décrites dans [connections.md](connections.md).

## Routage (P1)

Mode par défaut : `orthogonal` (segments H/V). Alternative : `routing: "straight"`.

Limites documentées :

- Évitement global des croisements d’arêtes **non** garanti
- Auto-relations : boucle extérieure à droite du nœud
- Relations multiples : offset de courbure pour les distinguer
