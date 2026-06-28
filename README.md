# Dendro

**Real-time dependency graph visualizer for Node.js codebases.**

Dendro crawls your codebase, parses all module imports, and constructs a real-time dependency graph. It outputs an interactive SVG or lightweight web page that visualizes modules as nodes connected by edges, highlights circular imports, and offers actionable suggestions for refactoring.

## Features

- **Instant Visibility** — Generate a dependency graph from a single CLI command with zero configuration
- **Actionable Insights** — Highlights circular imports, orphan modules, and high fan-out nodes with refactoring suggestions
- **Live Feedback** — Watch mode re-generates the graph on file changes with auto-refresh via WebSocket
- **Extensible Plugin System** — Hooks for pre-parse, post-graph, and pre-render to augment output or push to dashboards
- **Multiple Output Formats** — SVG (via Graphviz DOT), interactive web page (D3.js force layout), JSON, DOT
- **CI Integration** — JSON output with configurable exit codes for cycle thresholds
- **TypeScript Support** — Parses `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.cjs` files

## Installation

```bash
npm install -g dendro-cli
# or
npx dendro-cli
```

## Quick Start

```bash
# Analyze current directory, output SVG
dendro

# Analyze specific directory
dendro ./src

# Output JSON for CI
dendro --json

# Watch mode with interactive web page
dendro --watch --format web --open

# Multiple output formats
dendro --format svg,json,dot

# CI mode: exit with code 1 if cycles detected
dendro --ci --json
```

## CLI Options

| Option | Description | Default |
|--------|-------------|---------|
| `[directory]` | Project directory to analyze | `.` |
| `-o, --output <path>` | Output file path | `dendro-graph.svg` |
| `-f, --format <formats>` | Output formats: svg,json,dot,web | `svg` |
| `-w, --watch` | Watch mode: re-generate on file changes | |
| `--port <number>` | Web server port for watch mode | `3000` |
| `--include <patterns>` | Glob patterns to include (comma-separated) | |
| `--exclude <patterns>` | Glob patterns to exclude (comma-separated) | |
| `--max-fan-out <number>` | Max fan-out before warning | `10` |
| `--json` | Output JSON (shorthand for `--format json`) | |
| `--ci` | CI mode: exit with error if cycles detected | |
| `--config <path>` | Path to config file | |
| `--open` | Open browser in watch mode | |
| `--verbose` | Verbose logging | |

## Configuration File

Create `dendro.config.js` or `dendro.config.json` in your project root:

```js
// dendro.config.js
module.exports = {
  rootDir: 'src',
  include: ['**/*.js', '**/*.ts', '**/*.tsx'],
  exclude: ['**/test/**', '**/__tests__/**'],
  output: {
    format: ['svg', 'web', 'json'],
    file: 'dendro-graph',
    openBrowser: true,
  },
  watch: {
    debounce: 300,
    ignoreInitial: false,
  },
  ci: {
    failOnCycles: true,
    maxFanOut: 10,
  },
  plugins: ['./plugins/my-plugin.js'],
};
```

## Watch Mode

```bash
dendro --watch --format web --open
```

This starts a web server at `http://localhost:3000` with an interactive D3.js force-directed graph. The graph auto-updates via WebSocket when files change.

## CI Integration

```bash
dendro --ci --json
```

Outputs `dendro-graph.json` with full graph data. Exits with code 1 if cycles are detected.

## Plugin System

Plugins hook into the pipeline at three points:

```ts
interface DendroPlugin {
  name: string;
  version: string;
  hooks: {
    preParse?: (ctx: ParseContext) => Promise<ParseContext>;
    postGraph?: (graph: GraphData) => Promise<GraphData>;
    preRender?: (ctx: RenderContext) => Promise<RenderContext>;
  };
}
```

Example plugin that adds external npm dependency nodes:

```js
// plugins/npm-deps.js
module.exports = {
  name: 'npm-deps',
  version: '1.0.0',
  hooks: {
    postGraph(graph) {
      graph.nodes.forEach((node) => {
        if (node.type === 'external') {
          node.label = `📦 ${node.label}`;
        }
      });
      return graph;
    },
  },
};
```

## API Endpoints (Watch Mode)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/graph` | Full graph data (nodes, edges, cycles) |
| GET | `/api/graph/filter?q=pattern` | Filter by module name pattern |
| GET | `/api/metrics` | Aggregate metrics |
| GET | `/api/suggestions` | Refactoring suggestions |
| GET | `/api/health` | Health check |
| WS | `/` | WebSocket for live updates |

## Development

```bash
git clone https://github.com/your-org/dendro.git
cd dendro
npm install
npm run build
npm start -- ./test/fixtures/simple --verbose
```

### Testing

```bash
npm test                 # Run all tests
npm run test:unit        # Unit tests only
npm run test:integration # Integration tests only
```

## License

MIT
