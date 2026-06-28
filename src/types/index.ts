export interface ModuleNode {
  id: string;
  path: string;
  label: string;
  type: 'file' | 'external' | 'virtual';
  metrics: {
    fanIn: number;
    fanOut: number;
    depth: number;
    isCyclic: boolean;
  };
}

export interface ImportEdge {
  source: string;
  target: string;
  type: 'esm' | 'cjs' | 'dynamic';
  isCyclic: boolean;
}

export interface CycleGroup {
  id: string;
  moduleIds: string[];
  severity: 'info' | 'warning' | 'error';
}

export interface Suggestion {
  rule: string;
  severity: 'info' | 'warning' | 'error';
  message: string;
  affectedModuleIds: string[];
}

export interface GraphData {
  nodes: ModuleNode[];
  edges: ImportEdge[];
  cycles: CycleGroup[];
  suggestions: Suggestion[];
  metadata: {
    totalModules: number;
    totalEdges: number;
    totalCycles: number;
    generatedAt: string;
  };
}

export interface ParseContext {
  filePath: string;
  content: string;
  imports: ParsedImport[];
}

export interface ParsedImport {
  source: string;
  target: string;
  type: 'esm' | 'cjs' | 'dynamic';
  lineNumber: number;
}

export interface RenderContext {
  graph: GraphData;
  outputPath: string;
  format: 'svg' | 'web' | 'json' | 'dot';
}

export interface DendroPlugin {
  name: string;
  version: string;
  hooks: {
    preParse?: (ctx: ParseContext) => Promise<ParseContext>;
    postGraph?: (graph: GraphData) => Promise<GraphData>;
    preRender?: (ctx: RenderContext) => Promise<RenderContext>;
  };
}

export interface DendroConfig {
  rootDir?: string;
  include?: string[];
  exclude?: string[];
  output?: {
    format?: ('svg' | 'web' | 'json' | 'dot')[];
    file?: string;
    openBrowser?: boolean;
  };
  watch?: {
    debounce?: number;
    ignoreInitial?: boolean;
  };
  ci?: {
    failOnCycles?: boolean;
    maxFanOut?: number;
  };
  plugins?: string[];
}

export interface AppState {
  graph: GraphData | null;
  selectedNodeId: string | null;
  searchQuery: string;
  filterCyclesOnly: boolean;
  isWatching: boolean;
  lastUpdated: Date | null;
  error: string | null;
}

export type AppAction =
  | { type: 'SET_GRAPH'; payload: GraphData }
  | { type: 'SELECT_NODE'; payload: string | null }
  | { type: 'SET_SEARCH'; payload: string }
  | { type: 'TOGGLE_CYCLE_FILTER' }
  | { type: 'SET_WATCHING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null };
