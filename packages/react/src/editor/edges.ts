import type { DiagramEdge, NodePositions } from "@jsonflowjs/core";
import { positionsEqual } from "./positions.js";

export interface EditorSnapshot {
  positions: NodePositions;
  edges: DiagramEdge[];
}

export function blankSnapshot(): EditorSnapshot {
  return { positions: {}, edges: [] };
}

function edgeSignature(edge: DiagramEdge): string {
  return JSON.stringify([
    edge.id ?? "",
    edge.from,
    edge.to,
    edge.fromPort ?? null,
    edge.toPort ?? null,
    edge.directed ?? true,
    edge.type ?? "solid",
    edge.label ?? null,
    edge.style ?? null,
    edge.data ?? null,
  ]);
}

export function edgeListKey(edges: readonly DiagramEdge[]): string {
  return edges.map(edgeSignature).join("\n");
}

export function sameEdges(left: readonly DiagramEdge[], right: readonly DiagramEdge[]): boolean {
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index += 1) {
    if (edgeSignature(left[index]) !== edgeSignature(right[index])) return false;
  }
  return true;
}

export function sameSnapshot(left: EditorSnapshot, right: EditorSnapshot): boolean {
  return positionsEqual(left.positions, right.positions) && sameEdges(left.edges, right.edges);
}
