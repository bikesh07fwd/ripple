import dagre from '@dagrejs/dagre';

export const NODE_WIDTH = 180;
export const NODE_HEIGHT = 92;

// Asks dagre for positions, so that links point from left to right.
// Returns { serviceId: { x, y } }.
export function layoutGraph(services, dependencies) {
  const graph = new dagre.graphlib.Graph();
  graph.setGraph({ rankdir: 'LR', ranksep: 56, nodesep: 24 });
  graph.setDefaultEdgeLabel(() => ({}));

  services.forEach(({ id }) => graph.setNode(id, { width: NODE_WIDTH, height: NODE_HEIGHT }));
  dependencies.forEach(({ source, target }) => graph.setEdge(source, target));
  dagre.layout(graph);

  // dagre gives the centre of a node, but React Flow wants the top left corner.
  return Object.fromEntries(
    services.map(({ id }) => {
      const { x, y } = graph.node(id);
      return [id, { x: x - NODE_WIDTH / 2, y: y - NODE_HEIGHT / 2 }];
    }),
  );
}
