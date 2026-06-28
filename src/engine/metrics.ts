import type { ModuleNode, ImportEdge } from '../types/index.js';

export interface MetricsResult {
  totalModules: number;
  totalEdges: number;
  totalCycles: number;
  avgFanIn: number;
  avgFanOut: number;
  maxFanIn: number;
  maxFanOut: number;
  orphanModules: string[];
  highFanOutModules: string[];
}

export function computeMetrics(nodes: ModuleNode[], edges: ImportEdge[]): MetricsResult {
  const totalModules = nodes.length;
  const totalEdges = edges.length;
  const totalCycles = edges.filter((e) => e.isCyclic).length;

  const fanIns = nodes.map((n) => n.metrics.fanIn);
  const fanOuts = nodes.map((n) => n.metrics.fanOut);

  const avgFanIn = totalModules > 0 ? fanIns.reduce((a, b) => a + b, 0) / totalModules : 0;
  const avgFanOut = totalModules > 0 ? fanOuts.reduce((a, b) => a + b, 0) / totalModules : 0;
  const maxFanIn = fanIns.length > 0 ? Math.max(...fanIns) : 0;
  const maxFanOut = fanOuts.length > 0 ? Math.max(...fanOuts) : 0;

  const orphanModules = nodes
    .filter((n) => n.metrics.fanIn === 0 && n.metrics.fanOut === 0 && n.type === 'file')
    .map((n) => n.id);

  const highFanOutModules = nodes
    .filter((n) => n.metrics.fanOut > 10)
    .map((n) => n.id);

  return {
    totalModules,
    totalEdges,
    totalCycles,
    avgFanIn,
    avgFanOut,
    maxFanIn,
    maxFanOut,
    orphanModules,
    highFanOutModules,
  };
}

export function computeDepth(nodes: ModuleNode[], edges: ImportEdge[]): ModuleNode[] {
  const adj = new Map<string, string[]>();
  for (const node of nodes) adj.set(node.id, []);
  for (const edge of edges) {
    const list = adj.get(edge.source);
    if (list) list.push(edge.target);
  }

  const inDegree = new Map<string, number>();
  for (const node of nodes) inDegree.set(node.id, 0);
  for (const edge of edges) {
    inDegree.set(edge.target, (inDegree.get(edge.target) || 0) + 1);
  }

  const queue: string[] = [];
  const depth = new Map<string, number>();

  for (const node of nodes) {
    if ((inDegree.get(node.id) || 0) === 0) {
      queue.push(node.id);
      depth.set(node.id, 0);
    }
  }

  while (queue.length > 0) {
    const v = queue.shift()!;
    const currentDepth = depth.get(v) || 0;
    for (const neighbor of adj.get(v) || []) {
      const newDepth = currentDepth + 1;
      if (!depth.has(neighbor) || depth.get(neighbor)! < newDepth) {
        depth.set(neighbor, newDepth);
      }
      inDegree.set(neighbor, (inDegree.get(neighbor) || 0) - 1);
      if ((inDegree.get(neighbor) || 0) === 0) {
        queue.push(neighbor);
      }
    }
  }

  return nodes.map((node) => ({
    ...node,
    metrics: {
      ...node.metrics,
      depth: depth.get(node.id) ?? -1,
    },
  }));
}
