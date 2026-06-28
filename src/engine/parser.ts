import { readFileSync } from 'node:fs';
import { parse as acornParse, Options as AcornOptions } from 'acorn';
import { parse as acornLooseParse } from 'acorn-loose';
import type { ParsedImport } from '../types/index.js';

export interface ParserOptions {
  filePath: string;
  content?: string;
}

const esmImportRegex = /import\s+(?:(?:\*\s+as\s+\w+|\{[^}]*\}|\w+(?:\s*,\s*(?:\{[^}]*\}|\w+))?)\s+from\s+)?['"]([^'"]+)['"]/g;
const dynamicImportRegex = /import\s*\(?\s*['"]([^'"]+)['"]\s*\)?/g;
const cjsRequireRegex = /(?:const|let|var)\s+(?:\w+|\{[^}]*\})\s*=\s*require\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

function isNodeModule(importPath: string): boolean {
  return !importPath.startsWith('.') && !importPath.startsWith('/') && !importPath.startsWith('~');
}

function resolveModulePath(importer: string, importPath: string): string {
  if (isNodeModule(importPath)) {
    return `node_modules:${importPath}`;
  }
  return importPath;
}

export function parseImports(options: ParserOptions): ParsedImport[] {
  const { filePath } = options;
  const content = options.content ?? readFileSync(filePath, 'utf-8');
  const imports: ParsedImport[] = [];
  let lineNumber = 1;

  const lines = content.split('\n');
  for (const line of lines) {
    let match: RegExpExecArray | null;

    esmImportRegex.lastIndex = 0;
    while ((match = esmImportRegex.exec(line)) !== null) {
      const target = resolveModulePath(filePath, match[1]);
      imports.push({
        source: filePath,
        target,
        type: 'esm',
        lineNumber,
      });
    }

    dynamicImportRegex.lastIndex = 0;
    while ((match = dynamicImportRegex.exec(line)) !== null) {
      const target = resolveModulePath(filePath, match[1]);
      imports.push({
        source: filePath,
        target,
        type: 'dynamic',
        lineNumber,
      });
    }

    cjsRequireRegex.lastIndex = 0;
    while ((match = cjsRequireRegex.exec(line)) !== null) {
      const target = resolveModulePath(filePath, match[1]);
      imports.push({
        source: filePath,
        target,
        type: 'cjs',
        lineNumber,
      });
    }

    lineNumber++;
  }

  return imports;
}

export function parseImportsWithAcorn(options: ParserOptions): ParsedImport[] {
  const { filePath } = options;
  const content = options.content ?? readFileSync(filePath, 'utf-8');
  const imports: ParsedImport[] = [];

  let ast: any;
  try {
    ast = acornParse(content, {
      sourceType: 'module',
      ecmaVersion: 'latest',
      locations: true,
    } as AcornOptions);
  } catch {
    try {
      ast = acornLooseParse(content, {
        sourceType: 'module',
        ecmaVersion: 'latest',
        locations: true,
      } as any);
    } catch {
      return parseImports(options);
    }
  }

  function walkNode(node: any, parent?: any) {
    if (!node || typeof node !== 'object') return;

    if (node.type === 'ImportDeclaration' && node.source?.value) {
      const target = resolveModulePath(filePath, node.source.value);
      imports.push({
        source: filePath,
        target,
        type: 'esm',
        lineNumber: node.loc?.start?.line ?? 0,
      });
    }

    if (node.type === 'CallExpression' && node.callee?.name === 'require' && node.arguments[0]?.value) {
      const target = resolveModulePath(filePath, node.arguments[0].value);
      imports.push({
        source: filePath,
        target,
        type: 'cjs',
        lineNumber: node.loc?.start?.line ?? 0,
      });
    }

    if (node.type === 'ImportExpression' && node.source?.value) {
      const target = resolveModulePath(filePath, node.source.value);
      imports.push({
        source: filePath,
        target,
        type: 'dynamic',
        lineNumber: node.loc?.start?.line ?? 0,
      });
    }

    for (const key of Object.keys(node)) {
      if (key === 'parent') continue;
      const child = node[key];
      if (Array.isArray(child)) {
        for (const c of child) {
          if (c && typeof c.type === 'string') {
            walkNode(c, node);
          }
        }
      } else if (child && typeof child.type === 'string') {
        walkNode(child, node);
      }
    }
  }

  walkNode(ast);
  return imports;
}
