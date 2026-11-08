# Connexions interactives

L'hôte reste propriétaire du document. `JsonFlow` ne mute pas `data`. Une édition de lien produit un nouveau tableau d'arêtes et un `graphchange` : c'est cet événement qu'il faut écrire dans le modèle de l'application.

`validateDiagram` ne change pas. Un diagramme cyclique déjà valide le reste. La politique ci-dessous s'applique à `validateConnection` et aux gestes.

## Gestes

| Geste | Effet |
| --- | --- |
| Glisser un port vers un autre port | Crée une arête, de l'origine vers la cible |
| Glisser la poignée d'une extrémité | Reconnecte cette extrémité |
| Cliquer un lien, puis Suppr ou Retour arrière | Supprime le lien |
| Relâcher hors d'un port | Annule le geste, sans événement de rejet |
| `readOnly`, ou `connections={false}` | Les ports restent visibles, l'édition est bloquée |

Les ports déclarés sont dessinés sur `top`, `right`, `bottom` ou `left`. `kind` vaut `input`, `output` ou `bidirectional`. Sans `kind`, le port accepte les deux rôles. Une arête orientée part d'une sortie (ou d'un port bidirectionnel) et arrive sur une entrée (ou un port bidirectionnel).

Pendant le glisser, un trait suit le pointeur. `data-valid="false"` signale un port survolé que la validation refuse.

Les liens déjà ancrés suivent les nœuds pendant un déplacement : le routage est recalculé, en orthogonal ou en ligne droite selon `routing`.

## Politique structurelle

```tsx
<JsonFlow
  data={diagram}
  connectionPolicy={{
    allowCycles: true,
    allowSelfLoops: true,
    allowMultiple: true,
    allowDuplicates: false,
    requireMatchingPortTypes: false,
  }}
  connectionDirected
/>
```

| Option | Défaut | Effet |
| --- | --- | --- |
| `allowCycles` | `true` | Un lien qui ferme un chemin est refusé quand la valeur est `false` |
| `allowSelfLoops` | `true` | `from === to`. Indépendant des cycles |
| `allowMultiple` | `true` | Plusieurs arêtes entre la même paire ordonnée de nœuds |
| `allowDuplicates` | `false` | La même paire de ports et le même sens |
| `requireMatchingPortTypes` | `false` | Si les deux ports ont un `type`, ils doivent être égaux |

`port.type` est un nom libre. Core ne lui donne aucun sens métier. Un type manquant sur l'un des deux ports ne fait pas échouer `requireMatchingPortTypes`.

`connectionDirected={false}` crée des arêtes `directed: false` : pas de flèche, et le `kind` n'est pas imposé. `connect({ directed: true })` sur l'API impérative garde la valeur explicite.

Le style d'une arête est lu depuis `edge.style` : `stroke`, `strokeWidth`, `strokeDasharray`, `opacity`. `type: "dashed"` impose le pointillé. La couleur de la flèche suit le thème.

## Règles de l'hôte

Les règles métier restent dans l'application. Elles reçoivent les nœuds, donc leur `data` opaque, et ne sont appelées que si les contrôles structurels passent.

```ts
import { validateConnection, type ConnectionRule } from "@jsonflowjs/core";

const sameFamily: ConnectionRule = ({ fromNode, toNode }) => {
  const left = fromNode.data?.family;
  const right = toNode.data?.family;
  if (left === undefined || right === undefined || left === right) return true;
  return { ok: false, code: "family", message: "Familles incompatibles" };
};

validateConnection(diagram, edge, { rules: [sameFamily] });
```

`true` accepte. `false` ou une chaîne rejettent avec le code `host`. Un objet `{ ok: false, message, code? }` laisse l'hôte choisir le code.

## Résultat et codes

`validateConnection` renvoie `{ ok, issues }`. `connectNodes`, `disconnectNodes` et `reconnectNodes` renvoient un nouveau diagramme, ou les issues. L'entrée n'est pas modifiée.

| Code | Situation |
| --- | --- |
| `missing-node` | `from` ou `to` inconnu |
| `missing-port` | port cité mais absent du nœud |
| `missing-edge` | id d'arête inconnu |
| `port-kind` | sens incompatible avec `kind` |
| `port-type` | types différents alors que la politique l'exige |
| `duplicate` | même paire de ports, ou id d'arête déjà pris |
| `multiple` | deuxième lien entre les deux nœuds, politique fermée |
| `cycle` | le lien fermerait un chemin |
| `self-loop` | boucle interdite |
| `host` | règle de l'application, sauf si elle fournit un autre code |

Une reconnexion ignore l'arête en cours (`ignoreEdgeId`) pour ne pas la compter comme son propre doublon. Si l'extrémité retombe sur le même port, le résultat est `unchanged` et aucun événement n'est émis.

## Événements

`onEditorEvent` ajoute :

| Type | Moment |
| --- | --- |
| `edgecreate` | Lien ajouté par un geste ou `editorRef.connect` |
| `edgedelete` | Lien retiré |
| `edgereconnect` | Une extrémité a changé |
| `connectionreject` | La validation a refusé le geste ou l'appel |
| `graphchange` | La liste d'arêtes à enregistrer. `reason` vaut `create`, `delete`, `reconnect`, `undo` ou `redo` |

Synchronisez le modèle sur `graphchange` seulement. Les trois événements de lien décrivent l'intention ; les rejouer en plus du `graphchange` dupliquerait l'arête. Undo et redo émettent `graphchange` avec la liste restaurée, pas un second `edgecreate` ou `edgedelete`.

```tsx
const [doc, setDoc] = useState(diagram);

<JsonFlow
  data={doc}
  onEditorEvent={(event) => {
    if (event.type === "graphchange") setDoc(event.diagram);
  }}
/>
```

`event.diagram` reprend les coordonnées absolues courantes. `event.edges` est la liste complète. `editorRef` expose `getEdges`, `connect`, `disconnect` et `reconnect` pour les mêmes règles.

L'historique est commun aux déplacements et aux liens. Ctrl+Z ou Cmd+Z retire la dernière opération, lien ou position. En lecture seule, la pile ne bouge pas.

Les scénarios d'acceptation sont dans [specs/features/connections.feature](../specs/features/connections.feature).
