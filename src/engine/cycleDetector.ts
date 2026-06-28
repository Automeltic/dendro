import type { ImportEdge, CycleGroup } from '../types/index.js';

export function detectCycles(nodes: { id: string }[], edges: ImportEdge[]): CycleGroup[] {
  const adj = new Map<string, string[]>();
  for (const node of nodes) {
    adj.set(node.id, []);
  }
  for (const edge of edges) {
    const list = adj.get(edge.source);
    if (list) list.push(edge.target);
  }

  const index = new Map<string, number>();
  const lowlink = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  let currentIndex = 0;
  const cycles: CycleGroup[] = [];
  let cycleCounter = 0;

  function strongconnect(v: string) {
    index.set(v, currentIndex);
    lowlink.set(v, currentIndex);
    currentIndex++;
    stack.push(v);
    onStack.add(v);

    const neighbors = adj.get(v) || [];
    for (const w of neighbors) {
      if (!index.has(w)) {
        strongconnect(w);
        lowlink.set(v, Math.min(lowlink.get(v)!, lowlink.get(w)!));
      } else if (onStack.has(w)) {
        lowlink.set(v, Math.min(lowlink.get(v)!, index.get(w)!));
      }
    }

    if (lowlink.get(v) === index.get(v)) {
      const scc: string[] = [];
      let w: string | undefined;
      do {
        w = stack.pop()!;
        onStack.delete(w);
        scc.push(w);
      } while (w !== v);

      if (scc.length > 1 || (scc.length === 1 && (adj.get(scc[0]) || []).includes(scc[0]))) {
        cycleCounter++;
        const severity = scc.length > 3 ? 'error' : scc.length > 1 ? 'warning' : 'info';
        cycles.push({
          id: `cycle-${cycleCounter}`,
          moduleIds: scc,
          severity: severity as 'info' | 'warning' | 'error',
        });
      }
    }
  }

  for (const node of nodes) {
    if (!index.has(node.id)) {
      strongconnect(node.id);
    }
  }

  return cycles;
}

export function markCyclicEdges(edges: ImportEdge[], cycles: CycleGroup[]): ImportEdge[] {
  const cyclicNodeIds = new Set<string>();
  for (const cycle of cycles) {
    for (const id of cycle.moduleIds) {
      cyclicNodeIds.add(id);
    }
  }

  return edges.map((edge) => ({
    ...edge,
    isCyclic: cyclicNodeIds.has(edge.source) && cyclicNodeIds.has(edge.target),
  }));
}
