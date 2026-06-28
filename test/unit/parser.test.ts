import { describe, it, expect } from 'vitest';
import { parseImports, parseImportsWithAcorn } from '../../src/engine/parser.js';
import { resolve } from 'node:path';

describe('parser', () => {
  it('should parse ESM imports', () => {
    const imports = parseImports({
      filePath: '/test/index.js',
      content: `import { foo } from './bar.js';\nimport baz from './qux.js';`,
    });
    expect(imports).toHaveLength(2);
    expect(imports[0].target).toContain('bar.js');
    expect(imports[0].type).toBe('esm');
    expect(imports[1].target).toContain('qux.js');
  });

  it('should parse CJS require calls', () => {
    const imports = parseImports({
      filePath: '/test/index.js',
      content: `const fs = require('fs');\nconst path = require('path');`,
    });
    expect(imports).toHaveLength(2);
    expect(imports[0].type).toBe('cjs');
    expect(imports[0].target).toContain('fs');
  });

  it('should parse dynamic imports', () => {
    const imports = parseImports({
      filePath: '/test/index.js',
      content: `const mod = await import('./dynamic.js');`,
    });
    expect(imports).toHaveLength(1);
    expect(imports[0].type).toBe('dynamic');
  });

  it('should handle mixed import styles', () => {
    const imports = parseImports({
      filePath: '/test/index.js',
      content: `import { a } from './a.js';\nconst b = require('./b.js');\nconst c = await import('./c.js');`,
    });
    expect(imports).toHaveLength(3);
    expect(imports.map((i) => i.type)).toEqual(['esm', 'cjs', 'dynamic']);
  });

  it('should mark node_modules imports as external', () => {
    const imports = parseImports({
      filePath: '/test/index.js',
      content: `import express from 'express';`,
    });
    expect(imports[0].target).toBe('node_modules:express');
  });

  it('should parse with acorn', () => {
    const imports = parseImportsWithAcorn({
      filePath: '/test/index.js',
      content: `import { foo } from './bar.js';\nconst x = require('./baz.js');`,
    });
    expect(imports).toHaveLength(2);
  });
});
