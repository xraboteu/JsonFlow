# Custom Nodes

Les renderers React ne sont **pas** sérialisés dans le JSON. Ils sont fournis au composant :

```tsx
import { JsonFlow, type Diagram, type NodeRendererProps } from "@jsonflowjs/react";

function EntityNode({ label, data, width, height, selected }: NodeRendererProps) {
  const fields = (data?.fields as Array<{ name: string }> | undefined) ?? [];
  return (
    <g>
      <rect width={width} height={height} fill={selected ? "#dbeafe" : "#fff"} stroke="#334155" />
      <text x={8} y={20}>{label}</text>
      {fields.map((f, i) => (
        <text key={f.name} x={8} y={40 + i * 16}>{f.name}</text>
      ))}
    </g>
  );
}

const diagram: Diagram = {
  nodes: [
    {
      id: "users",
      label: "Users",
      type: "entity",
      width: 180,
      height: 100,
      data: { fields: [{ name: "Id" }, { name: "Email" }] },
    },
  ],
  edges: [],
};

<JsonFlow data={diagram} nodeRenderers={{ entity: EntityNode }} />;
```

## Contrat `NodeRendererProps`

- `id`, `label`, `data?`, `selected`, `width`, `height`, `ports`, `node`, `theme`, `onClick?`

## HTML dans SVG

Par défaut, renvoyez des éléments SVG. Pour du HTML, encapsulez dans un `<foreignObject>` **dans** votre renderer :

```tsx
function HtmlNode({ width, height, label }: NodeRendererProps) {
  return (
    <foreignObject width={width} height={height}>
      <div xmlns="http://www.w3.org/1999/xhtml">{label}</div>
    </foreignObject>
  );
}
```
