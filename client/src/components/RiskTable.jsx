import { ServiceIcon } from './ServiceIcon.jsx';

// `selectedId` is the service whose outage is being simulated, if any.
export function RiskTable({ ranking, selectedId, onSelectService }) {
  const others = Math.max(1, ranking.length - 1);
  const share = (count) => ({ width: `${(count / others) * 100}%` });

  return (
    <section>
      <h2>Risk ranking</h2>
      <p className="muted small">Other services affected if this one fails.</p>
      <table className="risk-table">
        <thead>
          <tr>
            <th>Service</th>
            <th className="number">Down</th>
            <th className="number">Degraded</th>
          </tr>
        </thead>
        <tbody>
          {ranking.map(({ serviceId, name, down, degraded }) => (
            // The click handler is on the row. The button makes it work with a
            // keyboard too, because its click event bubbles up to the row.
            <tr
              key={serviceId}
              className={serviceId === selectedId ? 'selected' : ''}
              onClick={() => onSelectService(serviceId)}
            >
              <td>
                <button type="button" className="risk-name">
                  <ServiceIcon name={name} size={16} /> {name}
                </button>
                <span className="share share-thin" aria-hidden="true">
                  <span className="share-down" style={share(down)} />
                  <span className="share-degraded" style={share(degraded)} />
                </span>
              </td>
              <td className="number">{down}</td>
              <td className="number">{degraded}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
