import { Sparkles } from 'lucide-react';
import { ErrorMessage } from './ErrorMessage.jsx';
import { Loading } from './Loading.jsx';
import { ServiceIcon } from './ServiceIcon.jsx';

// The AI explains the project in words. `summary` is null until the user asks
// for it, because every new summary costs a little money.
export function SummaryPanel({ summary, isPending, error, onCreate, onSelectService }) {
  if (isPending) return <Loading text="AI is reading your map…" />;

  if (!summary) {
    return (
      <section className="summary-start">
        <Sparkles size={22} aria-hidden="true" />
        <h2>What does this map tell you?</h2>
        <p className="muted">
          AI explains the system, its biggest risks and what to improve first. Only service names,
          criticality and links are sent (to DeepInfra), not owners.
        </p>
        <ErrorMessage error={error} />
        <button type="button" className="button-primary" onClick={onCreate}>
          Write a summary
        </button>
      </section>
    );
  }

  return (
    <article className="summary">
      <p>{summary.overview}</p>

      <h2>Biggest risks</h2>
      {summary.risks.length === 0 && <p className="muted">No outage affects another service.</p>}
      <ul>
        {summary.risks.map(({ serviceId, name, down, degraded, problem }) => (
          <li key={serviceId}>
            <div className="summary-service">
              <ServiceIcon name={name} size={18} />
              <h3>{name}</h3>
              <span className="summary-counts">
                <span className="count-down">{down} down</span>
                <span className="count-degraded">{degraded} degraded</span>
              </span>
            </div>
            <p>{problem}</p>
            <button type="button" className="button-link" onClick={() => onSelectService(serviceId)}>
              Simulate this outage
            </button>
          </li>
        ))}
      </ul>

      <h2>What to improve, most useful first</h2>
      <ol>
        {summary.improvements.map(({ title, detail, services }) => (
          <li key={title}>
            <h3>{title}</h3>
            <p>{detail}</p>
            {services.length > 0 && <p className="muted small">For {services.join(', ')}</p>}
          </li>
        ))}
      </ol>

      <p className="muted small">
        Written by AI, so check it before you act on it. The numbers come from Ripple’s own
        simulation.
      </p>
    </article>
  );
}
