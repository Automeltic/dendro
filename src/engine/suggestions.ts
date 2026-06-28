import type { ModuleNode, ImportEdge, CycleGroup, Suggestion } from '../types/index.js';

export interface SuggestionOptions {
  maxFanOut?: number;
}

export function generateSuggestions(
  nodes: ModuleNode[],
  edges: ImportEdge[],
  cycles: CycleGroup[],
  options: SuggestionOptions = {}
): Suggestion[] {
  const { maxFanOut = 10 } = options;
  const suggestions: Suggestion[] = [];

  for (const cycle of cycles) {
    const moduleNames = cycle.moduleIds.join(', ');
    suggestions.push({
      rule: 'circular-dep',
      severity: cycle.severity,
      message: `Circular dependency detected between ${moduleNames}. Extract shared logic into a new module.`,
      affectedModuleIds: cycle.moduleIds,
    });
  }

  for (const node of nodes) {
    if (node.metrics.fanOut > maxFanOut) {
      suggestions.push({
        rule: 'high-fan-out',
        severity: 'warning',
        message: `Module "${node.label}" has ${node.metrics.fanOut} outgoing dependencies (max allowed: ${maxFanOut}). Consider splitting into smaller modules.`,
        affectedModuleIds: [node.id],
      });
    }
  }

  for (const node of nodes) {
    if (node.metrics.fanIn === 0 && node.metrics.fanOut === 0 && node.type === 'file') {
      suggestions.push({
        rule: 'orphan-module',
        severity: 'info',
        message: `Module "${node.label}" has no dependencies and is not imported by any other module. Consider removing it if unused.`,
        affectedModuleIds: [node.id],
      });
    }
  }

  for (const node of nodes) {
    if (node.metrics.fanIn > 20) {
      suggestions.push({
        rule: 'high-fan-in',
        severity: 'info',
        message: `Module "${node.label}" is imported by ${node.metrics.fanIn} modules. Consider whether this is a stable, well-defined interface.`,
        affectedModuleIds: [node.id],
      });
    }
  }

  return suggestions;
}
