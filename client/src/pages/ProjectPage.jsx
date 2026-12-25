import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { DependencyGraph } from '../components/DependencyGraph.jsx';
import { DependencyList } from '../components/DependencyList.jsx';
import { EmptyProject } from '../components/EmptyProject.jsx';
import { ErrorMessage } from '../components/ErrorMessage.jsx';
import { GraphLegend } from '../components/GraphLegend.jsx';
import { Loading } from '../components/Loading.jsx';
import { RiskTable } from '../components/RiskTable.jsx';
import { ServiceList } from '../components/ServiceList.jsx';
import { SimulationPanel } from '../components/SimulationPanel.jsx';
import { useAction } from '../hooks/useAction.js';
import { hasSameServices } from '../utils/hasSameServices.js';

export function ProjectPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const projectUrl = `/projects/${projectId}`;

  const [data, setData] = useState(null); // { project, services, dependencies, ranking }
  const [version, setVersion] = useState(0); // goes up on every load, see DependencyGraph
  const [simulation, setSimulation] = useState(null);
  const latestRequest = useRef(0);

  // Used for the first load and after every edit. An edit can change every
  // result, so the old simulation is removed.
  async function reload() {
    const [details, { ranking }] = await Promise.all([
      api.get(projectUrl),
      api.get(`${projectUrl}/risk-ranking`),
    ]);
    latestRequest.current += 1; // ignore a simulation that is still running
    setSimulation(null);
    setData({ ...details, ranking });
    setVersion((current) => current + 1);
  }

  const load = useAction(reload);
  useEffect(() => {
    load.run();
  }, [projectId]);

  // If the user clicks two services quickly, the first reply may arrive last.
  // We only show the reply to the latest click.
  const simulate = useAction(async (serviceId) => {
    latestRequest.current += 1;
    const thisRequest = latestRequest.current;
    const result = await api.get(`${projectUrl}/services/${serviceId}/impact`);
    if (thisRequest !== latestRequest.current) return;

    if (!hasSameServices(data.services, result)) {
      await reload();
      throw new Error('This project was changed somewhere else. It is up to date now, so please click again.');
    }
    setSimulation(result);
  });

  const removeProject = useAction(async () => {
    if (!window.confirm(`Delete "${data.project.name}" and everything in it?`)) return;
    await api.delete(projectUrl);
    navigate('/projects');
  });

  if (!data) {
    return load.error ? (
      <>
        <ErrorMessage error={load.error} onRetry={load.run} />
        <Link to="/projects">Back to projects</Link>
      </>
    ) : (
      <Loading text="Loading project…" />
    );
  }

  const { project, services, dependencies, ranking } = data;

  return (
    <>
      <div className="page-header">
        <div>
          <Link to="/projects" className="small">
            ← Projects
          </Link>
          <h1>{project.name}</h1>
          {services.length > 0 && (
            <p className="muted">
              {services.length} services, {dependencies.length} dependencies
            </p>
          )}
        </div>
        <Link to={`${projectUrl}/import`} className="button">
          Import services
        </Link>
        <button
          type="button"
          className="button-danger"
          disabled={removeProject.isPending}
          onClick={() => removeProject.run()}
        >
          Delete project
        </button>
      </div>
      <ErrorMessage error={removeProject.error} />

      <ErrorMessage error={simulate.error} />

      {services.length === 0 && <EmptyProject importUrl={`${projectUrl}/import`} />}

      <div className={services.length > 0 ? 'workspace' : undefined}>
        {services.length > 0 && (
          <>
            <div className="workspace-graph card">
              <DependencyGraph
                key={version}
                services={services}
                dependencies={dependencies}
                simulation={simulation}
                onSelectService={simulate.run}
              />
              <GraphLegend />
            </div>
            <div className="workspace-side">
              <SimulationPanel
                services={services}
                simulation={simulation}
                onClear={() => setSimulation(null)}
              />
              <RiskTable
                ranking={ranking}
                selectedId={simulation?.failedServiceId}
                onSelectService={simulate.run}
              />
            </div>
          </>
        )}

        <div className="workspace-lists">
          <ServiceList projectUrl={projectUrl} services={services} onChange={reload} />
          {services.length > 1 && (
            <DependencyList
              projectUrl={projectUrl}
              services={services}
              dependencies={dependencies}
              onChange={reload}
            />
          )}
        </div>
      </div>
    </>
  );
}
