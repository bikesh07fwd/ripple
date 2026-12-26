import { MousePointerClick } from 'lucide-react';
import { motion } from 'motion/react';
import { STATUS } from '../utils/status.js';
import { ServiceIcon } from './ServiceIcon.jsx';
import { StatusBadge } from './StatusBadge.jsx';

const ORDER = ['down', 'degraded'];

export function SimulationPanel({ services, simulation, onClear }) {
  if (!simulation) {
    return (
      <section className="hint">
        <MousePointerClick size={20} aria-hidden="true" />
        <div>
          <h2>Simulate an outage</h2>
          <p className="muted">Click any service to see what else breaks when it goes down.</p>
        </div>
      </section>
    );
  }

  const { failedServiceId, results, counts, affectedOwners } = simulation;
  const nameById = new Map(services.map((service) => [service.id, service.name]));
  const failedName = nameById.get(failedServiceId);
  const others = services.length - 1;
  const totals = { ...counts, ok: others - counts.down - counts.degraded };

  // Down services first, then degraded. The failed service is in the title.
  const affected = ORDER.flatMap((status) =>
    services.filter(({ id }) => id !== failedServiceId && results[id].status === status),
  );

  return (
    <section aria-live="polite">
      <div className="outage-title">
        <span className="outage-icon">
          <ServiceIcon name={failedName} size={22} />
        </span>
        <h2>If {failedName} goes down</h2>
        <button type="button" className="button-quiet" onClick={onClear}>
          Clear
        </button>
      </div>

      {/* One bar for all other services, split by what happens to them. */}
      <div className="share" aria-hidden="true">
        {Object.entries(totals).map(([status, total]) => (
          <motion.span
            key={status}
            className={`share-${status}`}
            initial={{ width: 0 }}
            animate={{ width: `${(total / Math.max(1, others)) * 100}%` }}
          />
        ))}
      </div>
      <ul className="counts">
        {Object.entries(totals).map(([status, total]) => (
          <li key={status} className={`count-${status}`}>
            <strong>{total}</strong>
            <span>
              <span aria-hidden="true">{STATUS[status].icon}</span> {STATUS[status].label}
            </span>
          </li>
        ))}
      </ul>
      <p className="muted small">Counts are other services, not the one that failed.</p>

      <h3>Affected owners</h3>
      <ul className="owners">
        {affectedOwners.map(({ owner, services: names }) => (
          <li key={owner}>
            <strong>{owner === 'unassigned' ? 'No owner yet' : owner}</strong>
            <span className="muted">{names.join(', ')}</span>
          </li>
        ))}
      </ul>

      <h3>Failure paths</h3>
      {affected.length === 0 ? (
        <p className="muted">No other service is affected.</p>
      ) : (
        <ul className="paths">
          {affected.map(({ id }) => (
            <li key={id}>
              <StatusBadge status={results[id].status} />
              <span>{results[id].path.map((stepId) => nameById.get(stepId)).join(' → ')}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
