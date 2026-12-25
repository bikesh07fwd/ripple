import { Background, Controls, MarkerType, ReactFlow, useNodesState } from '@xyflow/react';
import '@xyflow/react/style.css';
import { useState } from 'react';
import { layoutGraph, NODE_HEIGHT, NODE_WIDTH } from '../utils/layoutGraph.js';
import { DependencyLink } from './DependencyLink.jsx';
import { ServiceNode } from './ServiceNode.jsx';

// Defined outside the component, so React Flow gets the same objects every render.
const nodeTypes = { service: ServiceNode };
const edgeTypes = { dependency: DependencyLink };

const LINK_COLOR = '#8b9da7';
const FAILURE_COLOR = '#b91c1c';

function createNodes(services, positions) {
  return services.map((service) => ({
    id: service.id,
    type: 'service',
    position: positions[service.id],
    width: NODE_WIDTH,
    height: NODE_HEIGHT,
    data: { service },
  }));
}

// The links that carried the failure. A path goes from the failed service
// outwards, so for each step the later service is the one that depends.
function getFailureLinks(results) {
  const links = new Set();
  for (const { path } of Object.values(results)) {
    for (let i = 1; i < path.length; i += 1) links.add(`${path[i]}>${path[i - 1]}`);
  }
  return links;
}

/**
 * `simulation` is null until the user simulates an outage.
 *
 * Positions are worked out once, when this component is first shown. The parent
 * changes our `key` after an edit, which creates a new graph with a new layout.
 */
export function DependencyGraph({ services, dependencies, simulation, onSelectService }) {
  const [layout] = useState(() => layoutGraph(services, dependencies));
  // React Flow's own hook: it stores positions and updates them while dragging.
  const [nodes, , onNodesChange] = useNodesState(() => createNodes(services, layout.positions));

  const nodesWithStatus = nodes.map((node) => ({
    ...node,
    data: {
      ...node.data,
      status: simulation?.results[node.id].status,
      isFailed: simulation?.failedServiceId === node.id,
    },
  }));

  // The bends were planned for the original positions, so a link stops using them
  // when the user drags one of its two services.
  const movedIds = new Set(
    nodes
      .filter(({ id, position }) => {
        const original = layout.positions[id];
        return position.x !== original.x || position.y !== original.y;
      })
      .map((node) => node.id),
  );

  const failureLinks = simulation ? getFailureLinks(simulation.results) : new Set();

  const edges = dependencies.map(({ id, source, target, type }) => {
    const carriedFailure = failureLinks.has(`${source}>${target}`);
    const color = carriedFailure ? FAILURE_COLOR : LINK_COLOR;
    return {
      id,
      source,
      target,
      type: 'dependency',
      data: { bends: movedIds.has(source) || movedIds.has(target) ? [] : layout.bends[id] },
      markerEnd: { type: MarkerType.ArrowClosed, color },
      style: {
        stroke: color,
        strokeWidth: carriedFailure ? 2.5 : 1.5,
        strokeDasharray: type === 'soft' ? '6 5' : undefined,
        opacity: simulation && !carriedFailure ? 0.45 : 1,
      },
    };
  });

  return (
    <div className="graph">
      <ReactFlow
        nodes={nodesWithStatus}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onNodeClick={(event, node) => onSelectService(node.id)}
        forceColorMode="light" // the default follows the computer, but our page is always light
        nodesConnectable={false}
        deleteKeyCode={null}
        minZoom={0.2}
        fitView
        fitViewOptions={{ maxZoom: 1 }}
      >
        <Background color="#c3ced4" gap={22} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
