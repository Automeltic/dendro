import { relative, dirname, resolve, extname } from 'node:path';
import type { ModuleNode, ImportEdge, ParsedImport, GraphData } from '../types/index.js';

export interface GraphBuilderOptions {
  rootDir: string;
}

export function buildGraph(
  files: string[],
  allImports: Map<string, ParsedImport[]>,
  options: GraphBuilderOptions
): { nodes: ModuleNode[]; edges: ImportEdge[] } {
  const { rootDir } = options;
  const nodeMap = new Map<string, ModuleNode>();
  const edgeSet = new Set<string>();

  for (const file of files) {
    const id = relative(rootDir, file);
    if (!nodeMap.has(id)) {
      nodeMap.set(id, {
        id,
        path: file,
        label: id,
        type: 'file',
        metrics: { fanIn: 0, fanOut: 0, depth: 0, isCyclic: false },
      });
    }
  }

  const edges: ImportEdge[] = [];

  for (const [file, imports] of allImports) {
    const sourceId = relative(rootDir, file);
    for (const imp of imports) {
      const targetPath = resolveTargetPath(file, imp.target, rootDir);
      const targetId = relative(rootDir, targetPath);

      if (!nodeMap.has(targetId)) {
        const isExternal = imp.target.startsWith('node_modules:');
        nodeMap.set(targetId, {
          id: targetId,
          path: targetPath,
          label: isExternal ? imp.target.replace('node_modules:', '') : targetId,
          type: isExternal ? 'external' : 'file',
          metrics: { fanIn: 0, fanOut: 0, depth: 0, isCyclic: false },
        });
      }

      const edgeKey = `${sourceId}->${targetId}`;
      if (!edgeSet.has(edgeKey)) {
        edgeSet.add(edgeKey);
        edges.push({
          source: sourceId,
          target: targetId,
          type: imp.type,
          isCyclic: false,
        });
      }
    }
  }

  const nodes = Array.from(nodeMap.values());

  for (const edge of edges) {
    const sourceNode = nodes.find((n) => n.id === edge.source);
    const targetNode = nodes.find((n) => n.id === edge.target);
    if (sourceNode) sourceNode.metrics.fanOut++;
    if (targetNode) targetNode.metrics.fanIn++;
  }

  return { nodes, edges };
}

function resolveTargetPath(sourceFile: string, importTarget: string, rootDir: string): string {
  if (importTarget.startsWith('node_modules:')) {
    return importTarget;
  }

  const sourceDir = dirname(sourceFile);
  const resolved = resolve(sourceDir, importTarget);

  const extensions = ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '/index.js', '/index.ts', '/index.jsx', '/index.tsx'];

  for (const ext of extensions) {
    const candidate = resolved + (ext.startsWith('/') ? '' : ext);
    try {
      if (require('node:fs').existsSync(candidate)) {
        return candidate;
      }
    } catch {
      continue;
    }
  }

  if (importTarget.endsWith('.js') || importTarget.endsWith('.ts') || importTarget.endsWith('.tsx') || importTarget.endsWith('.jsx')) {
    const noExt = resolved.replace(/\.(js|ts|jsx|tsx)$/, '');
    for (const ext of ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']) {
      const candidate = noExt + ext;
      try {
        if (require('node:fs').existsSync(candidate)) return candidate;
      } catch {
        continue;
      }
    }
  }

  return resolved;
}
