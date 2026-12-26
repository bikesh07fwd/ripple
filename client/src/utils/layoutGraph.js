import dagre from '@dagrejs/dagre';

export const NODE_WIDTH = 184;
export const NODE_HEIGHT = 56;
const COLUMN_GAP = 40;
const ROW_GAP = 24;
const MAX_IN_COLUMN = 6;

/**
 * Finds services that only ever get used, by exactly the same services. An app
 * with 30 outside services has 30 of these, and one column of 30 is unreadable.
 * Returns [[serviceId, ...], ...], only for groups that are too long for a column.
 */
function findLargeGroups(services, dependencies) {
  const groups = new Map(); // "ids of the users" -> service ids
  for (const { id } of services) {
    if (dependencies.some(({ source }) => source === id)) continue;
    const links = dependencies.filter(({ target }) => target === id);
    if (links.length === 0) continue;

    const users = links.map(({ source }) => source).sort().join();
    if (!groups.has(users)) groups.set(users, []);
    // Services that can take something down come first.
    if (links.some(({ type }) => type === 'hard')) groups.get(users).unshift(id);
    else groups.get(users).push(id);
  }
  return [...groups.values()].filter((ids) => ids.length > MAX_IN_COLUMN);
}

/**
 * Asks dagre for a layout where links point from left to right. A large group
 * is one big box for dagre, and we place its services in that box as a grid.
 *
 * Returns:
 *   positions - { serviceId: { x, y } }, the top left corner of each box
 *   bends     - { linkId: [{ x, y }] }, the points that take a link around the
 *               boxes in between. Empty if the link does not need any.
 */
export function layoutGraph(services, dependencies) {
  const graph = new dagre.graphlib.Graph();
  graph.setGraph({ rankdir: 'LR', ranksep: 56, nodesep: ROW_GAP });
  graph.setDefaultEdgeLabel(() => ({}));

  const boxOf = new Map(services.map(({ id }) => [id, id])); // service id -> dagre box id
  const grids = findLargeGroups(services, dependencies).map((ids, index) => {
    const columns = Math.ceil(Math.sqrt(ids.length * 0.3)); // fits the space next to the inspector
    const rows = Math.ceil(ids.length / columns);
    const boxId = `grid-${index}`;
    ids.forEach((id) => boxOf.set(id, boxId));
    graph.setNode(boxId, {
      width: columns * (NODE_WIDTH + COLUMN_GAP) - COLUMN_GAP,
      height: rows * (NODE_HEIGHT + ROW_GAP) - ROW_GAP,
    });
    return { boxId, ids, columns };
  });

  for (const { id } of services) {
    if (boxOf.get(id) === id) graph.setNode(id, { width: NODE_WIDTH, height: NODE_HEIGHT });
  }
  dependencies.forEach(({ source, target }) => graph.setEdge(boxOf.get(source), boxOf.get(target)));
  dagre.layout(graph);

  // dagre gives the centre of a box, but we need the top left corner.
  const corner = (boxId) => {
    const { x, y, width, height } = graph.node(boxId);
    return { x: x - width / 2, y: y - height / 2 };
  };

  const positions = {};
  const gridBends = {}; // service id -> the points that lead to it inside its grid
  for (const { id } of services) {
    if (boxOf.get(id) === id) positions[id] = corner(id);
  }
  for (const { boxId, ids, columns } of grids) {
    const { x: left, y: top } = corner(boxId);
    ids.forEach((id, index) => {
      const column = index % columns;
      const x = left + column * (NODE_WIDTH + COLUMN_GAP);
      const y = top + Math.floor(index / columns) * (NODE_HEIGHT + ROW_GAP);
      positions[id] = { x, y };
      // Links to the 2nd column and further travel through the gap above the row.
      const gapY = y - ROW_GAP / 2;
      gridBends[id] = column === 0 ? [] : [{ x: left, y: gapY }, { x: x - COLUMN_GAP + 12, y: gapY }];
    });
  }

  const bends = {};
  for (const { id, source, target } of dependencies) {
    // dagre gives 3 points for a link between neighbours, and more for a longer one.
    // The first and last are where it touches the two boxes. We leave them out,
    // because our links always start and end in the middle of a side.
    const { points } = graph.edge(boxOf.get(source), boxOf.get(target));
    const isLong = points.length > 3;
    const goesRight = positions[source].x < positions[target].x; // false in some cycles
    bends[id] = [...(isLong && goesRight ? points.slice(1, -1) : []), ...(gridBends[target] ?? [])];
  }

  return { positions, bends };
}
