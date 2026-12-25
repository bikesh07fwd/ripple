import dagre from '@dagrejs/dagre';

export const NODE_WIDTH = 180;
export const NODE_HEIGHT = 92;

/**
 * Asks dagre for a layout where links point from left to right.
 *
 * Returns:
 *   positions - { serviceId: { x, y } }, the top left corner of each box
 *   bends     - { linkId: [{ x, y }] }, the points that take a long link around
 *               the boxes in between. Empty if the link does not need any.
 */
export function layoutGraph(services, dependencies) {
  const graph = new dagre.graphlib.Graph();
  graph.setGraph({ rankdir: 'LR', ranksep: 56, nodesep: 24 });
  graph.setDefaultEdgeLabel(() => ({}));

  services.forEach(({ id }) => graph.setNode(id, { width: NODE_WIDTH, height: NODE_HEIGHT }));
  dependencies.forEach(({ source, target }) => graph.setEdge(source, target));
  dagre.layout(graph);

  const positions = {};
  for (const { id } of services) {
    // dagre gives the centre of a box, but React Flow wants the top left corner.
    const { x, y } = graph.node(id);
    positions[id] = { x: x - NODE_WIDTH / 2, y: y - NODE_HEIGHT / 2 };
  }

  const bends = {};
  for (const { id, source, target } of dependencies) {
    // dagre gives 3 points for a link between neighbours, and more for a longer one.
    // The first and last are where it touches the two boxes. We leave them out,
    // because our links always start and end in the middle of a side.
    const { points } = graph.edge(source, target);
    const isLong = points.length > 3;
    const goesRight = positions[source].x < positions[target].x; // false in some cycles
    bends[id] = isLong && goesRight ? points.slice(1, -1) : [];
  }

  return { positions, bends };
}
