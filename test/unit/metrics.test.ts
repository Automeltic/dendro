import { describe, it, expect } from 'vitest';
import { computeMetrics, computeDepth } from '../../src/engine/metrics.js';
import type { ModuleNode, ImportEdge } from '../../src/types/index.js';

describe('metrics', () => {
  it('should compute basic metrics', () => {
    const nodes: ModuleNode[] = [
      { id: 'a', path: '/a.js', label: 'a', type: 'file', metrics: { fanIn: 0, fanOut: 2, depth: 0, isCyclic: false } },
      { id: 'b', path: '/b.js', label: 'b', type: 'file', metrics: { fanIn: 1, fanOut: 1, depth: 0, isCyclic: false } },
      { id: 'c', path: '/c.js', label: 'c', type: 'file', metrics: { fanIn: 2, fanOut: 0, depth: 0, isCyclic: false } },
    ];
    const edges: ImportEdge[] = [
      { source: 'a', target: 'b', type: 'esm', isCyclic: false },
      { source: 'a', target: 'c', type: 'esm', isCyclic: false },
      { source: 'b', target: 'c', type: 'esm', isCyclic: false },
    ];

    const metrics = computeMetrics(nodes, edges);
    expect(metrics.totalModules).toBe(3);
    expect(metrics.totalEdges).toBe(3);
    expect(metrics.avgFanIn).toBe(1);
    expect(metrics.avgFanOut).toBe(1);
    expect(metrics.maxFanIn).toBe(2);
    expect(metrics.maxFanOut).toBe(2);
  });

  it('should compute depth', () => {
    const nodes: ModuleNode[] = [
      { id: 'a', path: '/a.js', label: 'a', type: 'file', metrics: { fanIn: 0, fanOut: 1, depth: 0, isCyclic: false } },
      { id: 'b', path: '/b.js', label: 'b', type: 'file', metrics: { fanIn: 1, fanOut: 1, depth: 0, isCyclic: false } },
      { id: 'c', path: '/c.js', label: 'c', type: 'file', metrics: { fanIn: 1, fanOut: 0, depth: 0, isCyclic: false } },
    ];
    const edges: ImportEdge[] = [
      { source: 'a', target: 'b', type: 'esm', isCyclic: false },
      { source: 'b', target: 'c', type: 'esm', isCyclic: false },
    ];

    const withDepth = computeDepth(nodes, edges);
    expect(withDepth.find((n) => n.id === 'a')!.metrics.depth).toBe(0);
    expect(withDepth.find((n) => n.id === 'b')!.metrics.depth).toBe(1);
    expect(withDepth.find((n) => n.id === 'c')!.metrics.depth).toBe(2);
  });
});
