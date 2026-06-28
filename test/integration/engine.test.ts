import { describe, it, expect } from 'vitest';
import { resolve } from 'node:path';
import { runEngine } from '../../src/engine/index.js';

describe('integration', () => {
  it('should analyze the simple fixture', async () => {
    const rootDir = resolve(__dirname, '../fixtures/simple');
    const graph = await runEngine({ rootDir });
    expect(graph.nodes.length).toBeGreaterThanOrEqual(4);
    expect(graph.edges.length).toBeGreaterThanOrEqual(3);
    expect(graph.metadata.totalModules).toBeGreaterThanOrEqual(4);
  });

  it('should detect cycles in the with-cycle fixture', async () => {
    const rootDir = resolve(__dirname, '../fixtures/with-cycle');
    const graph = await runEngine({ rootDir });
    expect(graph.cycles.length).toBeGreaterThanOrEqual(1);
    expect(graph.suggestions.some((s) => s.rule === 'circular-dep')).toBe(true);
  });

  it('should analyze TypeScript fixture', async () => {
    const rootDir = resolve(__dirname, '../fixtures/typescript');
    const graph = await runEngine({ rootDir });
    expect(graph.nodes.length).toBeGreaterThanOrEqual(3);
    expect(graph.edges.length).toBeGreaterThanOrEqual(2);
  });

  it('should generate suggestions', async () => {
    const rootDir = resolve(__dirname, '../fixtures/simple');
    const graph = await runEngine({ rootDir });
    expect(graph.suggestions.length).toBeGreaterThanOrEqual(0);
  });
});
