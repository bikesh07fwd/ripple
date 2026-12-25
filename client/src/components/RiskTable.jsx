// `selectedId` is the service whose outage is being simulated, if any.
export function RiskTable({ ranking, selectedId, onSelectService }) {
  return (
    <section className="card">
      <h2>Risk ranking</h2>
      <p className="muted small">Other services affected if this one fails. Click to simulate.</p>
      <table className="risk-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Service</th>
            <th className="number">Down</th>
            <th className="number">Degraded</th>
          </tr>
        </thead>
        <tbody>
          {ranking.map(({ serviceId, name, down, degraded }, index) => (
            // The click handler is on the row. The button makes it work with a
            // keyboard too, because its click event bubbles up to the row.
            <tr
              key={serviceId}
              className={serviceId === selectedId ? 'selected' : ''}
              onClick={() => onSelectService(serviceId)}
            >
              <td className="muted">{index + 1}</td>
              <td>
                <button type="button" className="button-link">
                  {name}
                </button>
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
