import { useEffect, useRef, useCallback } from 'react';
import * as d3 from 'd3';
import { useAppState } from '../context/AppContext';
import type { GraphData, ModuleNode, ImportEdge } from '../../../src/types/index';

export default function GraphCanvas() {
  const svgRef = useRef<SVGSVGElement>(null);
  const { state, dispatch } = useAppState();

  const filteredGraph = useCallback(() => {
    if (!state.graph) return null;
    let { nodes, edges } = state.graph;

    if (state.searchQuery) {
      const q = state.searchQuery.toLowerCase();
      nodes = nodes.filter((n) => n.label.toLowerCase().includes(q) || n.id.toLowerCase().includes(q));
      const nodeIds = new Set(nodes.map((n) => n.id));
      edges = edges.filter((e) => nodeIds.has(e.source) && nodeIds.has(e.target));
    }

    if (state.filterCyclesOnly) {
      const cyclicNodeIds = new Set(state.graph.cycles.flatMap((c) => c.moduleIds));
      nodes = nodes.filter((n) => cyclicNodeIds.has(n.id));
      const nodeIds = new Set(nodes.map((n) => n.id));
      edges = edges.filter((e) => nodeIds.has(e.source) && nodeIds.has(e.target) && e.isCyclic);
    }

    return { ...state.graph, nodes, edges };
  }, [state.graph, state.searchQuery, state.filterCyclesOnly]);

  useEffect(() => {
    if (!svgRef.current || !state.graph) return;

    const graph = filteredGraph();
    if (!graph) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const width = svgRef.current.clientWidth || 800;
    const height = svgRef.current.clientHeight || 600;

    svg.attr('viewBox', `0 0 ${width} ${height}`);

    const g = svg.append('g');

    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 4])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
      });

    svg.call(zoom);

    const simulation = d3.forceSimulation(graph.nodes as any)
      .force('link', d3.forceLink(graph.edges).id((d: any) => d.id).distance(100))
      .force('charge', d3.forceManyBody().strength(-300))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(30));

    const link = g.append('g')
      .selectAll('line')
      .data(graph.edges)
      .join('line')
      .attr('stroke', (d: ImportEdge) => d.isCyclic ? '#ef4444' : '#94a3b8')
      .attr('stroke-width', (d: ImportEdge) => d.isCyclic ? 2.5 : 1)
      .attr('stroke-dasharray', (d: ImportEdge) => d.type === 'dynamic' ? '5,5' : '')
      .attr('opacity', 0.6);

    const node = g.append('g')
      .selectAll('g')
      .data(graph.nodes)
      .join('g')
      .attr('cursor', 'pointer')
      .on('click', (_event: any, d: ModuleNode) => {
        dispatch({ type: 'SELECT_NODE', payload: d.id === state.selectedNodeId ? null : d.id });
      })
      .call(
        d3.drag<any, ModuleNode>()
          .on('start', (event, d) => {
            if (!event.active) simulation.alphaTarget(0.3).restart();
            d.fx = d.x;
            d.fy = d.y;
          })
          .on('drag', (event, d) => {
            d.fx = event.x;
            d.fy = event.y;
          })
          .on('end', (event, d) => {
            if (!event.active) simulation.alphaTarget(0);
            d.fx = null;
            d.fy = null;
          })
      );

    node.append('circle')
      .attr('r', 20)
      .attr('fill', (d: ModuleNode) => {
        if (d.id === state.selectedNodeId) return '#fde68a';
        if (d.metrics.isCyclic) return '#fecaca';
        if (d.type === 'external') return '#dbeafe';
        return '#e2e8f0';
      })
      .attr('stroke', (d: ModuleNode) => {
        if (d.id === state.selectedNodeId) return '#f59e0b';
        if (d.metrics.isCyclic) return '#ef4444';
        return '#64748b';
      })
      .attr('stroke-width', 1.5);

    node.append('text')
      .text((d: ModuleNode) => {
        const label = d.label.split('/').pop() || d.label;
        return label.length > 15 ? label.slice(0, 13) + '..' : label;
      })
      .attr('text-anchor', 'middle')
      .attr('dy', 4)
      .attr('font-size', '9px')
      .attr('font-family', 'monospace')
      .attr('fill', '#333');

    node.append('title')
      .text((d: ModuleNode) => `${d.label}\nFan-in: ${d.metrics.fanIn} | Fan-out: ${d.metrics.fanOut} | Depth: ${d.metrics.depth}`);

    simulation.on('tick', () => {
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y);

      node.attr('transform', (d: any) => `translate(${d.x},${d.y})`);
    });

    return () => {
      simulation.stop();
    };
  }, [state.graph, state.searchQuery, state.filterCyclesOnly, state.selectedNodeId]);

  return (
    <svg
      ref={svgRef}
      className="w-full h-full border border-gray-200 rounded-lg bg-white"
    />
  );
}
