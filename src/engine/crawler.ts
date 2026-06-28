import { readFileSync } from 'node:fs';
import { resolve, relative, isAbsolute } from 'node:path';
import ignore from 'ignore';
import { globSync } from 'glob';

export interface CrawlerOptions {
  rootDir: string;
  include?: string[];
  exclude?: string[];
}

export function crawlFiles(options: CrawlerOptions): string[] {
  const { rootDir, include = ['**/*.js', '**/*.jsx', '**/*.ts', '**/*.tsx', '**/*.mjs', '**/*.cjs'], exclude = [] } = options;

  const ig = ignore();
  const gitignorePath = resolve(rootDir, '.gitignore');
  try {
    const gitignoreContent = readFileSync(gitignorePath, 'utf-8');
    ig.add(gitignoreContent);
  } catch {
    // no .gitignore
  }
  ig.add(['node_modules', '.git', 'dist', 'build', 'coverage', ...exclude]);

  const allFiles = globSync(include, {
    cwd: rootDir,
    nodir: true,
    dot: false,
    absolute: true,
  });

  return allFiles.filter((file) => {
    const rel = relative(rootDir, file);
    return !ig.ignores(rel);
  });
}
