import { Link } from 'react-router-dom';
import { MiniGraph } from './MiniGraph.jsx';

const count = (number, one, many) => `${number} ${number === 1 ? one : many}`;

// `project` comes from GET /overview, with its graph and its riskiest service.
export function ProjectCard({ project }) {
  const { id, name, services, dependencies, riskiest } = project;
  const statuses = riskiest ? { [riskiest.serviceId]: { status: 'down', hop: 0 } } : {};

  return (
    <Link to={`/projects/${id}`} className="project-card">
      <div className="project-picture">
        {services.length > 0 ? (
          <MiniGraph
            services={services}
            dependencies={dependencies}
            statuses={statuses}
            compact
            label={`Map of ${name}`}
          />
        ) : (
          <span className="muted">No services yet</span>
        )}
      </div>
      <div className="project-text">
        <h2>{name}</h2>
        <p className="muted small">
          {count(services.length, 'service', 'services')}, {count(dependencies.length, 'link', 'links')}
        </p>
        {riskiest && (
          <p className="project-risk">
            If <strong>{riskiest.name}</strong> fails, {count(riskiest.down, 'goes down', 'go down')}
            {riskiest.degraded > 0 && ` and ${count(riskiest.degraded, 'gets worse', 'get worse')}`}
          </p>
        )}
      </div>
    </Link>
  );
}
