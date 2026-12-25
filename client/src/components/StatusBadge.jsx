import { STATUS } from '../utils/status.js';

export function StatusBadge({ status }) {
  const { icon, label } = STATUS[status];

  return (
    <span className={`badge badge-${status}`}>
      <span aria-hidden="true">{icon}</span> {label}
    </span>
  );
}
