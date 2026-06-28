import { useAppState } from '../context/AppContext';
import type { ModuleNode } from '../../../src/types/index';

export default function Sidebar() {
  const { state, dispatch } = useAppState();
  const { graph, selectedNodeId, searchQuery, filterCyclesOnly } = state;

  if (!graph) return null;

  const selectedNode = graph.nodes.find((n) => n.id === selectedNodeId);

  return (
    <div className="w-80 bg-white border-l border-gray-200 overflow-y-auto p-4 space-y-4">
      <div>
        <input
          type="text"
          placeholder="Search modules..."
          value={searchQuery}
          onChange={(e) => dispatch({ type: 'SET_SEARCH', payload: e.target.value })}
          className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
        />
      </div>

      <div className="flex items-center gap-2">
        <input
          type="checkbox"
          id="cycle-filter"
          checked={filterCyclesOnly}
          onChange={() => dispatch({ type: 'TOGGLE_CYCLE_FILTER' })}
          className="rounded"
        />
        <label htmlFor="cycle-filter" className="text-sm text-gray-700">Show cycles only</label>
      </div>

      <div className="text-xs text-gray-500 space-y-1">
        <p>Modules: {graph.nodes.length}</p>
        <p>Edges: {graph.edges.length}</p>
        <p>Cycles: {graph.cycles.length}</p>
        <p>Suggestions: {graph.suggestions.length}</p>
      </div>

      {selectedNode && (
        <div className="p-3 bg-yellow-50 border border-yellow-200 rounded">
          <p className="font-bold text-sm">{selectedNode.label}</p>
          <div className="text-xs mt-1 space-y-0.5 text-gray-600">
            <p>Fan-in: {selectedNode.metrics.fanIn}</p>
            <p>Fan-out: {selectedNode.metrics.fanOut}</p>
            <p>Depth: {selectedNode.metrics.depth}</p>
            <p>Cyclic: {selectedNode.metrics.isCyclic ? 'Yes' : 'No'}</p>
            <p>Type: {selectedNode.type}</p>
          </div>
        </div>
      )}

      {graph.cycles.length > 0 && (
        <div>
          <h3 className="font-bold text-sm text-red-600 mb-2">Cycles ({graph.cycles.length})</h3>
          <div className="space-y-2">
            {graph.cycles.map((cycle) => (
              <div key={cycle.id} className="p-2 bg-red-50 border border-red-200 rounded text-xs">
                <p className="font-medium text-red-700">{cycle.id}</p>
                <p className="text-gray-600 mt-0.5">{cycle.moduleIds.join(' → ')}</p>
                <span className={`inline-block mt-1 px-1.5 py-0.5 rounded text-xs font-medium ${
                  cycle.severity === 'error' ? 'bg-red-200 text-red-800' :
                  cycle.severity === 'warning' ? 'bg-yellow-200 text-yellow-800' :
                  'bg-blue-200 text-blue-800'
                }`}>{cycle.severity}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {graph.suggestions.length > 0 && (
        <div>
          <h3 className="font-bold text-sm text-blue-600 mb-2">Suggestions ({graph.suggestions.length})</h3>
          <div className="space-y-2">
            {graph.suggestions.slice(0, 10).map((s, i) => (
              <div key={i} className="p-2 bg-blue-50 border border-blue-200 rounded text-xs">
                <p className="font-medium text-blue-700">[{s.rule}]</p>
                <p className="text-gray-600 mt-0.5">{s.message}</p>
                <span className={`inline-block mt-1 px-1.5 py-0.5 rounded text-xs font-medium ${
                  s.severity === 'error' ? 'bg-red-200 text-red-800' :
                  s.severity === 'warning' ? 'bg-yellow-200 text-yellow-800' :
                  'bg-blue-200 text-blue-800'
                }`}>{s.severity}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
