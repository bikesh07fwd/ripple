import { Handle, Position } from '@xyflow/react';
import { ShieldAlert } from 'lucide-react';
import { ServiceIcon } from './ServiceIcon.jsx';
import { StatusBadge } from './StatusBadge.jsx';

// One service in the graph. `status` is undefined until a simulation runs. `hop`
// is the distance from the failure: the CSS uses it to delay each step.
export function ServiceNode({ data }) {
  const { service, status, isFailed, hop } = data;

  return (
    <div
      className={`node node-${status ?? 'idle'} ${isFailed ? 'node-failed' : ''}`}
      style={{ '--hop': hop }}
    >
      {/* Links are drawn between these two points. */}
      <Handle type="target" position={Position.Left} isConnectable={false} />
      {isFailed && <span className="node-rings" aria-hidden="true" />}
      <span className="node-icon">
        <ServiceIcon name={service.name} />
      </span>
      <div className="node-text">
        <div className="node-name" title={service.name}>
          {service.name}
        </div>
        <div className="node-info">
          {status ? (
            <StatusBadge status={status}>{isFailed ? 'Fails first' : undefined}</StatusBadge>
          ) : (
            <span title={service.owner}>
              {service.owner === 'unassigned' ? 'No owner yet' : service.owner}
            </span>
          )}
        </div>
      </div>
      {service.criticality === 'high' && (
        <span className="node-high" title="High criticality">
          <ShieldAlert size={14} aria-label="High criticality" />
        </span>
      )}
      <Handle type="source" position={Position.Right} isConnectable={false} />
    </div>
  );
}
