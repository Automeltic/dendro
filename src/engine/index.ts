import { crawlFiles } from './crawler.js';
import { parseImportsWithAcorn } from './parser.js';
import { buildGraph } from './graphBuilder.js';
import { detectCycles, markCyclicEdges } from './cycleDetector.js';
import { computeMetrics, computeDepth } from './metrics.js';
import { generateSuggestions } from './suggestions.js';
import type { GraphData, DendroPlugin, DendroConfig } from '../types/index.js';

export interface EngineOptions {
  rootDir: string;
  include?: string[];
  exclude?: string[];
  maxFanOut?: number;
  plugins?: DendroPlugin[];
}

export async function runEngine(options: EngineOptions): Promise<GraphData> {
  const { rootDir, include, exclude, maxFanOut, plugins = [] } = options;

  const files = crawlFiles({ rootDir, include, exclude });

  const allImports = new Map<string, import('../types/index.js').ParsedImport[]>();

  for (const file of files) {
    let parseCtx = { filePath: file, content: '', imports: [] as import('../types/index.js').ParsedImport[] };

    for (const plugin of plugins) {
      if (plugin.hooks.preParse) {
        parseCtx = await plugin.hooks.preParse(parseCtx);
      }
    }

    const imports = parseImportsWithAcorn({ filePath: file });
    allImports.set(file, imports);
  }

  let { nodes, edges } = buildGraph(files, allImports, { rootDir });

  const cycles = detectCycles(nodes, edges);
  edges = markCyclicEdges(edges, cycles);
  nodes = computeDepth(nodes, edges);

  const metrics = computeMetrics(nodes, edges);
  const suggestions = generateSuggestions(nodes, edges, cycles, { maxFanOut });

  for (const node of nodes) {
    node.metrics.isCyclic = cycles.some((c) => c.moduleIds.includes(node.id));
  }

  let graph: GraphData = {
    nodes,
    edges,
    cycles,
    suggestions,
    metadata: {
      totalModules: metrics.totalModules,
      totalEdges: metrics.totalEdges,
      totalCycles: cycles.length,
      generatedAt: new Date().toISOString(),
    },
  };

  for (const plugin of plugins) {
    if (plugin.hooks.postGraph) {
      graph = await plugin.hooks.postGraph(graph);
    }
  }

  return graph;
}
