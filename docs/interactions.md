# Interactions

Le détail de l'éditeur (déplacement, sélection multiple, rectangle, grille, historique, lecture seule) est dans [editor.md](editor.md). Les scénarios d'acceptation sont dans [specs/features/editor.feature](../specs/features/editor.feature).

```tsx
const editorRef = useRef<EditorApi | null>(null);

<JsonFlow
  data={diagram}
  editorRef={editorRef}
  showGrid
  snapToGrid
  onPositionsChange={(positions) => {
    setDiagram(withNodePositions(diagram, positions));
  }}
/>;

editorRef.current?.undo();
editorRef.current?.fitView();
editorRef.current?.resetView();
```

- Molette : zoom autour du pointeur
- Glisser le fond : panoramique
- Shift + glisser le fond : sélection rectangulaire
- Glisser un nœud : déplace la sélection
- Le document `data` n'est jamais muté
- Le zoom ne relance pas le layout

Les ports, la création d'un lien, sa reconnexion, sa suppression et les règles de validation sont décrits dans [connections.md](connections.md).

La sélection simple historique reste disponible :

```tsx
<JsonFlow data={diagram} selectedNodeId={id} onSelectionChange={setId} />
```

`readOnly` empêche toute écriture de position. Échap efface la sélection. `+` et `-` changent le zoom.
