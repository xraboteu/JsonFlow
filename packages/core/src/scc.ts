/**
 * Tarjan strongly connected components.
 * Deterministic: nodes are processed in the order provided.
 */
export function stronglyConnectedComponents(
  nodeIds: string[],
  edges: Array<{ from: string; to: string }>,
): string[][] {
  const index = new Map<string, number>();
  const lowlink = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  const adj = new Map<string, string[]>(nodeIds.map((id) => [id, []]));
  for (const e of edges) {
    if (e.from === e.to) continue; // self-loops do not create multi-node SCCs alone
    adj.get(e.from)?.push(e.to);
  }
  // Deterministic adjacency order
  for (const id of nodeIds) {
    adj.get(id)!.sort();
  }

  let nextIndex = 0;
  const components: string[][] = [];
  const order = new Map(nodeIds.map((id, index) => [id, index]));

  function strongConnect(v: string): void {
    index.set(v, nextIndex);
    lowlink.set(v, nextIndex);
    nextIndex += 1;
    stack.push(v);
    onStack.add(v);

    for (const w of adj.get(v) ?? []) {
      if (!index.has(w)) {
        strongConnect(w);
        lowlink.set(v, Math.min(lowlink.get(v)!, lowlink.get(w)!));
      } else if (onStack.has(w)) {
        lowlink.set(v, Math.min(lowlink.get(v)!, index.get(w)!));
      }
    }

    if (lowlink.get(v) === index.get(v)) {
      const comp: string[] = [];
      let w: string;
      do {
        w = stack.pop()!;
        onStack.delete(w);
        comp.push(w);
      } while (w !== v);
      if (comp.length > 1) {
        comp.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
      }
      components.push(comp);
    }
  }

  for (const id of nodeIds) {
    if (!index.has(id)) strongConnect(id);
  }

  // Components discovered in reverse finishing order; reverse for topo-friendly order
  return components.reverse();
}

/** Condense SCCs into a DAG and return topological levels per component index. */
export function componentLevels(
  components: string[][],
  edges: Array<{ from: string; to: string }>,
): number[] {
  const nodeToComp = new Map<string, number>();
  components.forEach((comp, i) => comp.forEach((id) => nodeToComp.set(id, i)));

  const n = components.length;
  const indegree = new Array(n).fill(0);
  const outgoing: number[][] = Array.from({ length: n }, () => []);
  const seen = new Set<string>();

  for (const e of edges) {
    if (e.from === e.to) continue;
    const a = nodeToComp.get(e.from);
    const b = nodeToComp.get(e.to);
    if (a === undefined || b === undefined || a === b) continue;
    const key = `${a}->${b}`;
    if (seen.has(key)) continue;
    seen.add(key);
    outgoing[a].push(b);
    indegree[b] += 1;
  }

  for (const list of outgoing) list.sort((a, b) => a - b);

  const level = new Array(n).fill(0);
  const queue = indegree
    .map((degree, index) => (degree === 0 ? index : -1))
    .filter((index) => index >= 0);
  // Preserve component discovery order among roots.
  queue.sort((a, b) => a - b);

  let head = 0;
  while (head < queue.length) {
    const current = queue[head];
    head += 1;
    for (const next of outgoing[current]) {
      level[next] = Math.max(level[next], level[current] + 1);
      indegree[next] -= 1;
      if (indegree[next] === 0) queue.push(next);
    }
  }

  return level;
}
