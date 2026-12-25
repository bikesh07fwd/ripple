import { BaseEdge, getBezierPath } from '@xyflow/react';
import { buildLinkPath } from '../utils/linkPath.js';

// One link in the graph. React Flow gives us its start, end, style and arrow.
// We only choose the path: around other boxes if there are bends, or else
// React Flow's normal curve.
export function DependencyLink(props) {
  const { id, sourceX, sourceY, targetX, targetY, data, style, markerEnd } = props;

  const path =
    data.bends.length > 0
      ? buildLinkPath([{ x: sourceX, y: sourceY }, ...data.bends, { x: targetX, y: targetY }])
      : getBezierPath(props)[0];

  return <BaseEdge id={id} path={path} style={style} markerEnd={markerEnd} />;
}
