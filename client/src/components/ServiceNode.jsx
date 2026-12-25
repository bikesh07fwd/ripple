import { Handle, Position } from '@xyflow/react';
import { StatusBadge } from './StatusBadge.jsx';

// One service in the graph. `status` is undefined until a simulation runs.
export function ServiceNode({ data }) {
  const { service, status, isFailed } = data;

  return (
    <div className={`node node-${status ?? 'idle'} ${isFailed ? 'node-failed' : ''}`}>
      {/* Links are drawn between these two points. */}
      <Handle type="target" position={Position.Left} isConnectable={false} />
      <div className="node-name" title={service.name}>
        {service.name}
      </div>
      <div className="node-info" title={service.owner}>
        {service.criticality} · {service.owner}
      </div>
      {status && <StatusBadge status={status} />}
      {isFailed && <span className="node-origin">Starts here</span>}
      <Handle type="source" position={Position.Right} isConnectable={false} />
    </div>
  );
}
