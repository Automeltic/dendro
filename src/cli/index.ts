#!/usr/bin/env node
import { Command } from 'commander';
import { resolve } from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import picocolors from 'picocolors';
import { runEngine } from '../engine/index.js';
import { renderSVG, renderJSON, renderDot, renderWithPlugins } from '../output/renderer.js';
import { createWebServer } from '../output/webServer.js';
import { PluginManager } from '../plugin/manager.js';
import type { DendroConfig, DendroPlugin } from '../types/index.js';

const program = new Command();

program
  .name('dendro')
  .description('Real-time dependency graph visualizer for Node.js codebases')
  .version('1.0.0');

program
  .argument('[directory]', 'Project directory to analyze', '.')
  .option('-o, --output <path>', 'Output file path', 'dendro-graph.svg')
  .option('-f, --format <formats>', 'Output formats: svg,json,dot,web (comma-separated)', 'svg')
  .option('-w, --watch', 'Watch mode: re-generate on file changes')
  .option('--port <number>', 'Web server port for watch mode', '3000')
  .option('--include <patterns>', 'Glob patterns to include (comma-separated)')
  .option('--exclude <patterns>', 'Glob patterns to exclude (comma-separated)')
  .option('--max-fan-out <number>', 'Max fan-out before warning', '10')
  .option('--json', 'Output JSON (shorthand for --format json)')
  .option('--ci', 'CI mode: exit with error if cycles detected')
  .option('--config <path>', 'Path to config file')
  .option('--open', 'Open browser in watch mode')
  .option('--verbose', 'Verbose logging')
  .action(async (directory, options) => {
    const rootDir = resolve(process.cwd(), directory);
    const config = loadConfig(options.config, rootDir);

    const include = options.include ? options.include.split(',') : config.include;
    const exclude = options.exclude ? options.exclude.split(',') : config.exclude;
    const formats = options.json ? ['json'] : (options.format ? options.format.split(',') : config.output?.format || ['svg']);
    const maxFanOut = parseInt(options.maxFanOut, 10) || config.ci?.maxFanOut || 10;
    const port = parseInt(options.port, 10) || 3000;
    const watch = options.watch || false;
    const openBrowser = options.open || config.output?.openBrowser || false;
    const verbose = options.verbose || false;

    const pluginManager = new PluginManager();
    const pluginPaths = config.plugins || [];
    for (const pluginPath of pluginPaths) {
      try {
        const fullPath = resolve(rootDir, pluginPath);
        pluginManager.loadFromModule(fullPath);
        if (verbose) console.log(picocolors.gray(`Loaded plugin: ${pluginPath}`));
      } catch (err) {
        console.error(picocolors.yellow(`Failed to load plugin: ${pluginPath}`));
      }
    }

    async function generateAndRender() {
      const startTime = Date.now();
      if (verbose) console.log(picocolors.cyan('Crawling files...'));

      const graph = await runEngine({
        rootDir,
        include,
        exclude,
        maxFanOut,
        plugins: pluginManager.getPlugins(),
      });

      const elapsed = Date.now() - startTime;
      if (verbose) {
        console.log(picocolors.green(`Found ${graph.nodes.length} modules, ${graph.edges.length} edges, ${graph.cycles.length} cycles in ${elapsed}ms`));
      }

      for (const format of formats) {
        const outputPath = getOutputPath(format, options.output, config);
        await renderWithPlugins(
          { graph, outputPath, format: format as 'svg' | 'web' | 'json' | 'dot' },
          pluginManager.getPlugins()
        );
        if (verbose) console.log(picocolors.green(`Wrote ${format} output to ${outputPath}`));
      }

      if (graph.cycles.length > 0) {
        console.log(picocolors.yellow(`\n⚠ ${graph.cycles.length} circular dependenc${graph.cycles.length === 1 ? 'y' : 'ies'} detected:`));
        for (const cycle of graph.cycles) {
          console.log(picocolors.red(`  ${cycle.id}: ${cycle.moduleIds.join(' → ')}`));
        }
      }

      if (graph.suggestions.length > 0) {
        console.log(picocolors.cyan(`\n💡 ${graph.suggestions.length} suggestion${graph.suggestions.length === 1 ? '' : 's'}:`));
        for (const s of graph.suggestions.slice(0, 5)) {
          const color = s.severity === 'error' ? picocolors.red : s.severity === 'warning' ? picocolors.yellow : picocolors.blue;
          console.log(color(`  [${s.rule}] ${s.message}`));
        }
        if (graph.suggestions.length > 5) {
          console.log(picocolors.gray(`  ... and ${graph.suggestions.length - 5} more`));
        }
      }

      if (options.ci || config.ci?.failOnCycles) {
        if (graph.cycles.length > 0) {
          console.error(picocolors.red(`\n✖ CI check failed: ${graph.cycles.length} cycle(s) detected`));
          process.exit(1);
        }
        console.log(picocolors.green('\n✓ CI check passed: no cycles detected'));
      }

      return graph;
    }

    const graph = await generateAndRender();

    if (watch) {
      console.log(picocolors.cyan(`\n👀 Watch mode enabled. Watching for changes in ${rootDir}...`));

      let webServer: ReturnType<typeof createWebServer> | null = null;
      if (formats.includes('web')) {
        webServer = createWebServer({ port, graphData: graph });
        if (openBrowser) {
          const { execSync } = await import('node:child_process');
          try {
            execSync(`xdg-open http://localhost:${port} 2>/dev/null || open http://localhost:${port} 2>/dev/null || start http://localhost:${port}`, { stdio: 'ignore' });
          } catch {}
        }
      }

      const chokidar = await import('chokidar');
      let debounceTimer: ReturnType<typeof setTimeout> | null = null;
      const debounceMs = config.watch?.debounce || 300;

      const watcher = chokidar.watch(rootDir, {
        ignored: ['**/node_modules/**', '**/.git/**', '**/dist/**', '**/build/**', '**/coverage/**', ...(exclude || [])],
        ignoreInitial: config.watch?.ignoreInitial || true,
      });

      watcher.on('change', async (filePath) => {
        if (debounceTimer) clearTimeout(debounceTimer);
        debounceTimer = setTimeout(async () => {
          if (verbose) console.log(picocolors.gray(`File changed: ${filePath}`));
          const newGraph = await generateAndRender();
          if (webServer) {
            webServer.updateGraph(newGraph);
          }
        }, debounceMs);
      });

      process.on('SIGINT', () => {
        console.log(picocolors.cyan('\nShutting down...'));
        watcher.close();
        if (webServer) webServer.close();
        process.exit(0);
      });

      await new Promise(() => {});
    }
  });

program.parse(process.argv);

function loadConfig(configPath: string | undefined, rootDir: string): DendroConfig {
  const paths = configPath
    ? [resolve(process.cwd(), configPath)]
    : [resolve(rootDir, 'dendro.config.js'), resolve(rootDir, 'dendro.config.json')];

  for (const p of paths) {
    if (existsSync(p)) {
      try {
        if (p.endsWith('.json')) {
          return JSON.parse(readFileSync(p, 'utf-8'));
        }
        return require(p) as DendroConfig;
      } catch (err) {
        console.error(picocolors.yellow(`Warning: Could not load config from ${p}`));
      }
    }
  }
  return {};
}

function getOutputPath(format: string, outputOption: string, config: DendroConfig): string {
  const base = outputOption || config.output?.file || 'dendro-graph';
  const extMap: Record<string, string> = { svg: '.svg', json: '.json', dot: '.dot', web: '.html' };
  const baseName = base.replace(/\.(svg|json|dot|html)$/, '');
  return `${baseName}${extMap[format] || '.svg'}`;
}
