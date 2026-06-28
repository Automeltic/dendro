import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { execSync } from 'node:child_process';
import type { GraphData, RenderContext } from '../types/index.js';

export function renderSVG(graph: GraphData, outputPath: string): void {
  const dot = buildDotGraph(graph);
  const dir = dirname(outputPath);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

  const dotPath = outputPath.replace(/\.svg$/, '.dot');
  writeFileSync(dotPath, dot, 'utf-8');

  try {
    execSync(`dot -Tsvg "${dotPath}" -o "${outputPath}"`, { stdio: 'pipe' });
  } catch {
    const fallbackSvg = generateFallbackSvg(graph);
    writeFileSync(outputPath, fallbackSvg, 'utf-8');
  }
}

export function renderJSON(graph: GraphData, outputPath: string): void {
  const dir = dirname(outputPath);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(outputPath, JSON.stringify(graph, null, 2), 'utf-8');
}

export function renderDot(graph: GraphData, outputPath: string): void {
  const dot = buildDotGraph(graph);
  const dir = dirname(outputPath);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(outputPath, dot, 'utf-8');
}

function buildDotGraph(graph: GraphData): string {
  const lines: string[] = [];
  lines.push('digraph Dendro {');
  lines.push('  rankdir=LR;');
  lines.push('  node [shape=box, style=filled, fillcolor="#e2e8f0", fontname="monospace"];');
  lines.push('  edge [fontname="monospace", fontsize=10];');
  lines.push('  graph [dpi=150, bgcolor="#ffffff", fontname="monospace"];');

  for (const node of graph.nodes) {
    const color = node.metrics.isCyclic ? '#fecaca' : node.type === 'external' ? '#dbeafe' : '#e2e8f0';
    const escapedLabel = node.label.replace(/"/g, '\\"');
    lines.push(`  "${node.id}" [label="${escapedLabel}", fillcolor="${color}"];`);
  }

  for (const edge of graph.edges) {
    const color = edge.isCyclic ? '#ef4444' : '#64748b';
    const style = edge.type === 'dynamic' ? 'dashed' : 'solid';
    const label = edge.type;
    lines.push(`  "${edge.source}" -> "${edge.target}" [color="${color}", style="${style}", label="${label}"];`);
  }

  if (graph.cycles.length > 0) {
    lines.push('  // Cycles detected:');
    for (const cycle of graph.cycles) {
      lines.push(`  // Cycle ${cycle.id}: ${cycle.moduleIds.join(' -> ')} (${cycle.severity})`);
    }
  }

  lines.push('}');
  return lines.join('\n');
}

function generateFallbackSvg(graph: GraphData): string {
  const width = 1200;
  const height = 800;
  const nodeRadius = 30;
  const padding = 100;

  const svgLines: string[] = [];
  svgLines.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`);
  svgLines.push(`<rect width="${width}" height="${height}" fill="#ffffff"/>`);
  svgLines.push(`<text x="20" y="30" font-family="monospace" font-size="16" font-weight="bold">Dendro Dependency Graph</text>`);
  svgLines.push(`<text x="20" y="50" font-family="monospace" font-size="12" fill="#666">${graph.nodes.length} modules, ${graph.edges.length} edges, ${graph.cycles.length} cycles</text>`);

  const cols = Math.ceil(Math.sqrt(graph.nodes.length));
  const cellW = (width - padding * 2) / cols;
  const cellH = (height - padding * 2) / Math.ceil(graph.nodes.length / cols);

  const positions = new Map<string, { x: number; y: number }>();
  graph.nodes.forEach((node, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = padding + col * cellW + cellW / 2;
    const y = padding + row * cellH + cellH / 2;
    positions.set(node.id, { x, y });
  });

  for (const edge of graph.edges) {
    const src = positions.get(edge.source);
    const tgt = positions.get(edge.target);
    if (src && tgt) {
      const color = edge.isCyclic ? '#ef4444' : '#94a3b8';
      svgLines.push(`<line x1="${src.x}" y1="${src.y}" x2="${tgt.x}" y2="${tgt.y}" stroke="${color}" stroke-width="${edge.isCyclic ? 2 : 1}" stroke-dasharray="${edge.type === 'dynamic' ? '5,5' : ''}"/>`);
    }
  }

  for (const node of graph.nodes) {
    const pos = positions.get(node.id);
    if (pos) {
      const color = node.metrics.isCyclic ? '#fecaca' : '#e2e8f0';
      svgLines.push(`<circle cx="${pos.x}" cy="${pos.y}" r="${nodeRadius}" fill="${color}" stroke="${node.metrics.isCyclic ? '#ef4444' : '#64748b'}" stroke-width="1.5"/>`);
      const label = node.label.length > 20 ? node.label.slice(0, 18) + '..' : node.label;
      svgLines.push(`<text x="${pos.x}" y="${pos.y + 4}" text-anchor="middle" font-family="monospace" font-size="10" fill="#333">${label.replace(/"/g, '&quot;')}</text>`);
    }
  }

  svgLines.push('</svg>');
  return svgLines.join('\n');
}

export async function renderWithPlugins(ctx: RenderContext, plugins: import('../types/index.js').DendroPlugin[]): Promise<void> {
  for (const plugin of plugins) {
    if (plugin.hooks.preRender) {
      ctx = await plugin.hooks.preRender(ctx);
    }
  }

  switch (ctx.format) {
    case 'svg':
      renderSVG(ctx.graph, ctx.outputPath);
      break;
    case 'json':
      renderJSON(ctx.graph, ctx.outputPath);
      break;
    case 'dot':
      renderDot(ctx.graph, ctx.outputPath);
      break;
    case 'web':
      renderJSON(ctx.graph, ctx.outputPath.replace(/\.html$/, '.json'));
      break;
  }
}
