import { STATUS } from '../utils/status.js';
import { StatusBadge } from './StatusBadge.jsx';

const ORDER = ['down', 'degraded'];

function Count({ status, value }) {
  return (
    <div className={`count count-${status}`}>
      <strong>{value}</strong>
      <span>
        <span aria-hidden="true">{STATUS[status].icon}</span> {STATUS[status].label}
      </span>
    </div>
  );
}

export function SimulationPanel({ services, simulation, onClear }) {
  if (!simulation) {
    return (
      <section className="card">
        <h2>Simulate an outage</h2>
        <p className="muted">
          Click a service in the graph, or a row in the risk ranking, to see what else breaks when
          it goes down.
        </p>
      </section>
    );
  }

  const { failedServiceId, results, counts, affectedOwners } = simulation;
  const nameById = new Map(services.map((service) => [service.id, service.name]));
  const unaffected = services.length - 1 - counts.down - counts.degraded;

  // Down services first, then degraded. The failed service is in the title.
  const affected = ORDER.flatMap((status) =>
    services.filter(({ id }) => id !== failedServiceId && results[id].status === status),
  );

  return (
    <section className="card" aria-live="polite">
      <div className="card-header">
        <h2>If {nameById.get(failedServiceId)} goes down</h2>
        <button type="button" className="button-quiet" onClick={onClear}>
          Clear
        </button>
      </div>

      <div className="counts">
        <Count status="down" value={counts.down} />
        <Count status="degraded" value={counts.degraded} />
        <Count status="ok" value={unaffected} />
      </div>
      <p className="muted small">Counts are other services, not the one that failed.</p>

      <h3>Affected owners</h3>
      <ul className="owners">
        {affectedOwners.map(({ owner, services: names }) => (
          <li key={owner}>
            <strong>{owner}</strong> <span className="muted">{names.join(', ')}</span>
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
