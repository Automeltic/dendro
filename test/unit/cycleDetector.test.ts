import { describe, it, expect } from 'vitest';
import { detectCycles, markCyclicEdges } from '../../src/engine/cycleDetector.js';
import type { ImportEdge } from '../../src/types/index.js';

describe('cycleDetector', () => {
  it('should detect a simple cycle', () => {
    const nodes = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    const edges: ImportEdge[] = [
      { source: 'a', target: 'b', type: 'esm', isCyclic: false },
      { source: 'b', target: 'c', type: 'esm', isCyclic: false },
      { source: 'c', target: 'a', type: 'esm', isCyclic: false },
    ];
    const cycles = detectCycles(nodes, edges);
    expect(cycles.length).toBeGreaterThanOrEqual(1);
    expect(cycles[0].moduleIds).toContain('a');
    expect(cycles[0].moduleIds).toContain('b');
    expect(cycles[0].moduleIds).toContain('c');
  });

  it('should return empty for a DAG', () => {
    const nodes = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    const edges: ImportEdge[] = [
      { source: 'a', target: 'b', type: 'esm', isCyclic: false },
      { source: 'b', target: 'c', type: 'esm', isCyclic: false },
    ];
    const cycles = detectCycles(nodes, edges);
    expect(cycles.length).toBe(0);
  });

  it('should detect a self-loop', () => {
    const nodes = [{ id: 'a' }];
    const edges: ImportEdge[] = [
      { source: 'a', target: 'a', type: 'esm', isCyclic: false },
    ];
    const cycles = detectCycles(nodes, edges);
    expect(cycles.length).toBeGreaterThanOrEqual(1);
  });

  it('should mark cyclic edges', () => {
    const nodes = [{ id: 'a' }, { id: 'b' }];
    const edges: ImportEdge[] = [
      { source: 'a', target: 'b', type: 'esm', isCyclic: false },
      { source: 'b', target: 'a', type: 'esm', isCyclic: false },
    ];
    const cycles = detectCycles(nodes, edges);
    const marked = markCyclicEdges(edges, cycles);
    expect(marked.every((e) => e.isCyclic)).toBe(true);
  });
});
