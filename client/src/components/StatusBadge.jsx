import { STATUS } from '../utils/status.js';

// `children` replaces the normal label.
export function StatusBadge({ status, children }) {
  const { icon, label } = STATUS[status];

  return (
    <span className={`badge badge-${status}`}>
      <span aria-hidden="true">{icon}</span> {children ?? label}
    </span>
  );
}
