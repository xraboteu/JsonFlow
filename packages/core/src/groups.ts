import type { Diagram, PositionedGroup, PositionedNode } from "./types.js";

const PAD = 22;
const NEST = 18;

/**
 * Frames around grouped nodes. A parent frame uses a larger pad so it
 * strictly contains its descendants. Empty groups are omitted.
 */
export function positionGroups(
  diagram: Diagram,
  nodes: PositionedNode[],
): PositionedGroup[] {
  const declared = diagram.groups;
  if (!declared?.length) return [];

  const children = new Map<string, string[]>();
  for (const group of declared) {
    if (!group.parentId) continue;
    const list = children.get(group.parentId) ?? [];
    list.push(group.id);
    children.set(group.parentId, list);
  }

  const subtreeDepth = new Map<string, number>();
  const depthOf = (id: string): number => {
    const cached = subtreeDepth.get(id);
    if (cached !== undefined) return cached;
    const kids = children.get(id) ?? [];
    const depth = kids.length === 0 ? 0 : 1 + Math.max(...kids.map(depthOf));
    subtreeDepth.set(id, depth);
    return depth;
  };

  const ancestorDepth = new Map<string, number>();
  const fromRoot = (id: string): number => {
    const cached = ancestorDepth.get(id);
    if (cached !== undefined) return cached;
    const parent = declared.find((group) => group.id === id)?.parentId;
    const depth = parent ? fromRoot(parent) + 1 : 0;
    ancestorDepth.set(id, depth);
    return depth;
  };

  const descendants = new Map<string, Set<string>>();
  const collect = (id: string): Set<string> => {
    const cached = descendants.get(id);
    if (cached) return cached;
    const set = new Set<string>([id]);
    for (const child of children.get(id) ?? []) {
      for (const item of collect(child)) set.add(item);
    }
    descendants.set(id, set);
    return set;
  };

  const frames = declared.flatMap((group) => {
    const ids = collect(group.id);
    const members = nodes.filter(
      (node) => node.group !== undefined && ids.has(node.group),
    );
    if (members.length === 0) return [];
    const pad = PAD + NEST * depthOf(group.id);
    const minX = Math.min(...members.map((node) => node.x)) - pad;
    const minY = Math.min(...members.map((node) => node.y)) - pad;
    const maxX = Math.max(...members.map((node) => node.x + node.width)) + pad;
    const maxY = Math.max(...members.map((node) => node.y + node.height)) + pad;
    const frame: PositionedGroup = {
      id: group.id,
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY,
      nodeIds: members
        .filter((node) => node.group === group.id)
        .map((node) => node.id),
    };
    if (group.label !== undefined) frame.label = group.label;
    if (group.parentId !== undefined) frame.parentId = group.parentId;
    if (group.data !== undefined) frame.data = group.data;
    return [frame];
  });

  return frames.sort(
    (a, b) => fromRoot(a.id) - fromRoot(b.id) || a.id.localeCompare(b.id),
  );
}
