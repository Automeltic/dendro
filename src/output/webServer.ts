import { createServer, type Server as HttpServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server as SocketIOServer } from 'socket.io';
import type { GraphData } from '../types/index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

export interface WebServerOptions {
  port: number;
  graphData: GraphData;
  frontendPath?: string;
}

export interface WebServerInstance {
  server: HttpServer;
  io: SocketIOServer;
  updateGraph: (data: GraphData) => void;
  close: () => Promise<void>;
}

export function createWebServer(options: WebServerOptions): WebServerInstance {
  const { port, graphData } = options;
  const app = express();
  const httpServer = createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
  });

  const frontendDist = options.frontendPath || resolve(__dirname, '../../dist/frontend');

  app.use(express.json());

  app.get('/api/graph', (_req, res) => {
    res.json(currentGraph);
  });

  app.get('/api/graph/filter', (req, res) => {
    const pattern = req.query.q as string || '';
    if (!pattern) return res.json(currentGraph);

    const filtered = {
      ...currentGraph,
      nodes: currentGraph.nodes.filter((n) => n.label.includes(pattern) || n.id.includes(pattern)),
      edges: currentGraph.edges.filter(
        (e) => e.source.includes(pattern) || e.target.includes(pattern)
      ),
    };
    res.json(filtered);
  });

  app.get('/api/metrics', (_req, res) => {
    const { nodes, edges, cycles } = currentGraph;
    res.json({
      totalModules: nodes.length,
      totalEdges: edges.length,
      totalCycles: cycles.length,
      avgFanIn: nodes.length > 0 ? nodes.reduce((a, n) => a + n.metrics.fanIn, 0) / nodes.length : 0,
      avgFanOut: nodes.length > 0 ? nodes.reduce((a, n) => a + n.metrics.fanOut, 0) / nodes.length : 0,
      maxFanIn: nodes.length > 0 ? Math.max(...nodes.map((n) => n.metrics.fanIn)) : 0,
      maxFanOut: nodes.length > 0 ? Math.max(...nodes.map((n) => n.metrics.fanOut)) : 0,
      orphanModules: nodes.filter((n) => n.metrics.fanIn === 0 && n.metrics.fanOut === 0 && n.type === 'file').map((n) => n.id),
    });
  });

  app.get('/api/suggestions', (_req, res) => {
    res.json({ suggestions: currentGraph.suggestions });
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  if (existsSync(frontendDist)) {
    app.use(express.static(frontendDist));
    app.use((_req, res, next) => {
      const indexPath = resolve(frontendDist, 'index.html');
      if (existsSync(indexPath) && _req.accepts('html')) {
        res.sendFile(indexPath);
      } else {
        next();
      }
    });
  } else {
    app.use((_req, res, _next) => {
      res.json({ message: 'Dendro API server running. Build frontend with: npm run build:frontend', graph: '/api/graph' });
    });
  }

  let currentGraph = graphData;

  io.on('connection', (socket) => {
    socket.emit('graph-update', { type: 'graph-update', data: currentGraph });
  });

  httpServer.listen(port, () => {
    console.log(`Dendro web server running at http://localhost:${port}`);
  });

  return {
    server: httpServer,
    io,
    updateGraph(data: GraphData) {
      currentGraph = data;
      io.emit('graph-update', { type: 'graph-update', data });
    },
    close() {
      return new Promise((resolve) => httpServer.close(() => resolve()));
    },
  };
}
