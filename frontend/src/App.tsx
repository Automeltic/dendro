import { useEffect } from 'react';
import { AppProvider, useAppState } from './context/AppContext';
import GraphCanvas from './components/GraphCanvas';
import Sidebar from './components/Sidebar';
import type { GraphData } from '../../src/types/index';

function AppContent() {
  const { state, dispatch } = useAppState();

  useEffect(() => {
    async function fetchGraph() {
      try {
        const res = await fetch('/api/graph');
        const data: GraphData = await res.json();
        dispatch({ type: 'SET_GRAPH', payload: data });
      } catch (err) {
        dispatch({ type: 'SET_ERROR', payload: 'Failed to fetch graph data. Is the Dendro server running?' });
      }
    }

    fetchGraph();

    let ws: WebSocket | null = null;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}`;

    try {
      ws = new WebSocket(wsUrl);
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'graph-update' && msg.data) {
            dispatch({ type: 'SET_GRAPH', payload: msg.data });
          }
        } catch {}
      };
      ws.onopen = () => dispatch({ type: 'SET_WATCHING', payload: true });
      ws.onclose = () => dispatch({ type: 'SET_WATCHING', payload: false });
    } catch {}

    return () => {
      if (ws) ws.close();
    };
  }, []);

  return (
    <div className="h-screen flex flex-col">
      <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-bold text-gray-800">Dendro</h1>
          <span className="text-xs text-gray-400">Dependency Graph</span>
        </div>
        <div className="flex items-center gap-3">
          {state.isWatching && (
            <span className="flex items-center gap-1 text-xs text-green-600">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              Live
            </span>
          )}
          {state.lastUpdated && (
            <span className="text-xs text-gray-400">
              Updated: {state.lastUpdated.toLocaleTimeString()}
            </span>
          )}
          <button
            onClick={async () => {
              try {
                const res = await fetch('/api/graph');
                const data: GraphData = await res.json();
                dispatch({ type: 'SET_GRAPH', payload: data });
              } catch {}
            }}
            className="px-3 py-1.5 text-xs bg-gray-100 hover:bg-gray-200 rounded transition-colors"
          >
            Refresh
          </button>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        <div className="flex-1 p-4">
          {state.error ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center text-gray-400">
                <p className="text-lg mb-2">No graph data</p>
                <p className="text-sm">{state.error}</p>
              </div>
            </div>
          ) : state.graph ? (
            <GraphCanvas />
          ) : (
            <div className="flex items-center justify-center h-full">
              <div className="text-center text-gray-400">
                <div className="animate-spin w-8 h-8 border-2 border-gray-300 border-t-blue-500 rounded-full mx-auto mb-3" />
                <p className="text-sm">Loading graph...</p>
              </div>
            </div>
          )}
        </div>
        <Sidebar />
      </main>

      <footer className="bg-white border-t border-gray-200 px-4 py-2 text-xs text-gray-400 flex justify-between">
        <span>Dendro v1.0.0</span>
        <span>
          {state.graph
            ? `${state.graph.nodes.length} modules · ${state.graph.edges.length} edges · ${state.graph.cycles.length} cycles`
            : 'Waiting for data...'}
        </span>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
