import { describe, it, expect } from 'vitest';
import { generateSuggestions } from '../../src/engine/suggestions.js';
import type { ModuleNode, ImportEdge, CycleGroup } from '../../src/types/index.js';

describe('suggestions', () => {
  it('should generate circular dependency suggestions', () => {
    const nodes: ModuleNode[] = [
      { id: 'a.js', path: '/a.js', label: 'a.js', type: 'file', metrics: { fanIn: 1, fanOut: 1, depth: 0, isCyclic: true } },
      { id: 'b.js', path: '/b.js', label: 'b.js', type: 'file', metrics: { fanIn: 1, fanOut: 1, depth: 0, isCyclic: true } },
    ];
    const edges: ImportEdge[] = [
      { source: 'a.js', target: 'b.js', type: 'esm', isCyclic: true },
      { source: 'b.js', target: 'a.js', type: 'esm', isCyclic: true },
    ];
    const cycles: CycleGroup[] = [
      { id: 'cycle-1', moduleIds: ['a.js', 'b.js'], severity: 'warning' },
    ];

    const suggestions = generateSuggestions(nodes, edges, cycles);
    expect(suggestions.some((s) => s.rule === 'circular-dep')).toBe(true);
  });

  it('should generate high fan-out suggestions', () => {
    const nodes: ModuleNode[] = [
      { id: 'hub.js', path: '/hub.js', label: 'hub.js', type: 'file', metrics: { fanIn: 0, fanOut: 15, depth: 0, isCyclic: false } },
    ];
    const suggestions = generateSuggestions(nodes, [], [], { maxFanOut: 10 });
    expect(suggestions.some((s) => s.rule === 'high-fan-out')).toBe(true);
  });

  it('should generate orphan module suggestions', () => {
    const nodes: ModuleNode[] = [
      { id: 'orphan.js', path: '/orphan.js', label: 'orphan.js', type: 'file', metrics: { fanIn: 0, fanOut: 0, depth: 0, isCyclic: false } },
    ];
    const suggestions = generateSuggestions(nodes, [], []);
    expect(suggestions.some((s) => s.rule === 'orphan-module')).toBe(true);
  });
});
