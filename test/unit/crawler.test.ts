import { describe, it, expect } from 'vitest';
import { crawlFiles } from '../../src/engine/crawler.js';
import { resolve } from 'node:path';

describe('crawler', () => {
  const fixtureDir = resolve(__dirname, '../fixtures/simple');

  it('should find all JS files in the simple fixture', () => {
    const files = crawlFiles({ rootDir: fixtureDir });
    expect(files.length).toBeGreaterThanOrEqual(4);
    expect(files.some((f) => f.endsWith('index.js'))).toBe(true);
    expect(files.some((f) => f.endsWith('helper.js'))).toBe(true);
    expect(files.some((f) => f.endsWith('logger.js'))).toBe(true);
    expect(files.some((f) => f.endsWith('config.js'))).toBe(true);
  });

  it('should exclude node_modules', () => {
    const files = crawlFiles({ rootDir: fixtureDir });
    expect(files.every((f) => !f.includes('node_modules'))).toBe(true);
  });

  it('should respect custom exclude patterns', () => {
    const files = crawlFiles({ rootDir: fixtureDir, exclude: ['**/utils/**'] });
    expect(files.some((f) => f.includes('utils'))).toBe(false);
  });
});
