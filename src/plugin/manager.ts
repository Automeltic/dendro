import type { DendroPlugin, GraphData, ParseContext, RenderContext } from '../types/index.js';

export class PluginManager {
  private plugins: DendroPlugin[] = [];

  register(plugin: DendroPlugin): void {
    this.plugins.push(plugin);
  }

  loadFromModule(modulePath: string): void {
    const plugin = require(modulePath) as DendroPlugin;
    if (plugin && plugin.name && plugin.hooks) {
      this.register(plugin);
    }
  }

  getPlugins(): DendroPlugin[] {
    return this.plugins;
  }

  async runPreParse(ctx: ParseContext): Promise<ParseContext> {
    let result = ctx;
    for (const plugin of this.plugins) {
      if (plugin.hooks.preParse) {
        result = await plugin.hooks.preParse(result);
      }
    }
    return result;
  }

  async runPostGraph(graph: GraphData): Promise<GraphData> {
    let result = graph;
    for (const plugin of this.plugins) {
      if (plugin.hooks.postGraph) {
        result = await plugin.hooks.postGraph(result);
      }
    }
    return result;
  }

  async runPreRender(ctx: RenderContext): Promise<RenderContext> {
    let result = ctx;
    for (const plugin of this.plugins) {
      if (plugin.hooks.preRender) {
        result = await plugin.hooks.preRender(result);
      }
    }
    return result;
  }
}
