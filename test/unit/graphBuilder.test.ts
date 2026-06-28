import { describe, it, expect } from 'vitest';
import { buildGraph } from '../../src/engine/graphBuilder.js';
import type { ParsedImport } from '../../src/types/index.js';

describe('graphBuilder', () => {
  it('should build nodes and edges from files and imports', () => {
    const files = ['/project/src/index.js', '/project/src/utils/helper.js'];
    const allImports = new Map<string, ParsedImport[]>();
    allImports.set('/project/src/index.js', [
      { source: '/project/src/index.js', target: '/project/src/utils/helper.js', type: 'esm', lineNumber: 1 },
    ]);

    const { nodes, edges } = buildGraph(files, allImports, { rootDir: '/project' });
    expect(nodes).toHaveLength(2);
    expect(edges).toHaveLength(1);
    expect(edges[0].source).toBe('src/index.js');
    expect(edges[0].target).toBe('src/utils/helper.js');
  });

  it('should compute fan-in and fan-out', () => {
    const files = ['/p/a.js', '/p/b.js', '/p/c.js'];
    const allImports = new Map<string, ParsedImport[]>();
    allImports.set('/p/a.js', [
      { source: '/p/a.js', target: '/p/b.js', type: 'esm', lineNumber: 1 },
      { source: '/p/a.js', target: '/p/c.js', type: 'esm', lineNumber: 2 },
    ]);
    allImports.set('/p/b.js', [
      { source: '/p/b.js', target: '/p/c.js', type: 'esm', lineNumber: 1 },
    ]);

    const { nodes } = buildGraph(files, allImports, { rootDir: '/p' });
    const a = nodes.find((n) => n.id === 'a.js')!;
    const b = nodes.find((n) => n.id === 'b.js')!;
    const c = nodes.find((n) => n.id === 'c.js')!;

    expect(a.metrics.fanOut).toBe(2);
    expect(a.metrics.fanIn).toBe(0);
    expect(b.metrics.fanOut).toBe(1);
    expect(b.metrics.fanIn).toBe(1);
    expect(c.metrics.fanOut).toBe(0);
    expect(c.metrics.fanIn).toBe(2);
  });
});
