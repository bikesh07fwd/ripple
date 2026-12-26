import { BaseEdge, getBezierPath } from '@xyflow/react';
import { buildLinkPath } from '../utils/linkPath.js';

// One link in the graph. React Flow gives us its start, end, style and arrow.
// We choose the path: around other boxes if there are bends, or else React
// Flow's normal curve. If the failure used this link, a dot travels along it.
export function DependencyLink(props) {
  const { id, sourceX, sourceY, targetX, targetY, data, style, markerEnd } = props;

  const path =
    data.bends.length > 0
      ? buildLinkPath([{ x: sourceX, y: sourceY }, ...data.bends, { x: targetX, y: targetY }])
      : getBezierPath(props)[0];

  return (
    <>
      <BaseEdge id={id} path={path} style={style} markerEnd={markerEnd} />
      {data.carriedFailure && (
        <circle r="3.5" className="link-dot" style={{ '--hop': data.hop }}>
          {/* From 1 to 0: backwards, because a failure goes from target to source. */}
          <animateMotion
            path={path}
            dur="1.6s"
            repeatCount="indefinite"
            keyPoints="1;0"
            keyTimes="0;1"
            calcMode="linear"
          />
        </circle>
      )}
    </>
  );
}
