import { Import, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { api } from '../api/client.js';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { DependencyGraph } from '../components/DependencyGraph.jsx';
import { DependencyList } from '../components/DependencyList.jsx';
import { EmptyProject } from '../components/EmptyProject.jsx';
import { ErrorMessage } from '../components/ErrorMessage.jsx';
import { GraphLegend } from '../components/GraphLegend.jsx';
import { Inspector } from '../components/Inspector.jsx';
import { Loading } from '../components/Loading.jsx';
import { RiskTable } from '../components/RiskTable.jsx';
import { ServiceList } from '../components/ServiceList.jsx';
import { SimulationPanel } from '../components/SimulationPanel.jsx';
import { SummaryPanel } from '../components/SummaryPanel.jsx';
import { useProjects } from '../context/ProjectsContext.jsx';
import { useAction } from '../hooks/useAction.js';
import { hasSameServices } from '../utils/hasSameServices.js';

export function ProjectPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { reloadProjects } = useProjects();
  const [searchParams, setSearchParams] = useSearchParams();
  const projectUrl = `/projects/${projectId}`;

  const [data, setData] = useState(null); // { project, services, dependencies, ranking }
  const [version, setVersion] = useState(0); // goes up on every load, see DependencyGraph
  const [simulation, setSimulation] = useState(null);
  const [summary, setSummary] = useState(null); // { version, ...what the AI wrote }
  const [tab, setTab] = useState('impact');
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

  // After an edit, the sidebar and the search need the new data too.
  async function reloadAll() {
    await Promise.all([reload(), reloadProjects()]);
  }

  const load = useAction(reload);
  useEffect(() => {
    load.run();
  }, [projectId]);

  // If the user clicks two services quickly, the first reply may arrive last.
  // We only show the reply to the latest click.
  const simulate = useAction(async (serviceId) => {
    setTab('impact');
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

  // Remembers which version of the project it is about, so that it disappears
  // after an edit, also if the edit happened while the AI was still writing.
  const summarize = useAction(async () => {
    const result = await api.post(`${projectUrl}/summary`);
    setSummary({ version, ...result.summary });
  });

  // The search (Ctrl+K) opens ?fail=<service id> to simulate that outage.
  const failId = searchParams.get('fail');
  useEffect(() => {
    if (!data || !failId) return;
    setSearchParams({}, { replace: true });
    simulate.run(failId);
  }, [data, failId]);

  const removeProject = useAction(async () => {
    await api.delete(projectUrl);
    toast.success(`${data.project.name} deleted`);
    reloadProjects();
    navigate('/projects');
  });

  if (!data) {
    return (
      <div className="page">
        {load.error ? (
          <>
            <ErrorMessage error={load.error} onRetry={load.run} />
            <Link to="/projects">Back to projects</Link>
          </>
        ) : (
          <Loading text="Loading project…" />
        )}
      </div>
    );
  }

  const { project, services, dependencies, ranking } = data;

  const header = (
    <header className="project-header">
      <h1>{project.name}</h1>
      {services.length > 0 && (
        <p className="muted">
          {services.length} services, {dependencies.length} dependencies
        </p>
      )}
      <div className="project-actions">
        <Link to={`${projectUrl}/import`} className="button">
          <Import size={16} aria-hidden="true" /> Import services
        </Link>
        <ConfirmDialog
          title={`Delete ${project.name}?`}
          description="All of its services and links are deleted. This cannot be undone."
          confirmLabel="Delete it"
          onConfirm={() => removeProject.run()}
        >
          <button type="button" className="button-quiet" disabled={removeProject.isPending}>
            <Trash2 size={16} aria-hidden="true" /> Delete project
          </button>
        </ConfirmDialog>
      </div>
    </header>
  );

  if (services.length === 0) {
    return (
      <div className="page">
        {header}
        <ErrorMessage error={removeProject.error} />
        <EmptyProject importUrl={`${projectUrl}/import`} />
        <div className="card">
          <ServiceList
            projectUrl={projectUrl}
            services={services}
            onChange={() => {
              setTab('services'); // the first service is there: stay with the form
              return reloadAll();
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="project">
      {header}
      <div className="canvas">
        <DependencyGraph
          key={version}
          services={services}
          dependencies={dependencies}
          simulation={simulation}
          onSelectService={simulate.run}
        />
        <GraphLegend />
      </div>

      <Inspector tab={tab} onTabChange={setTab}>
        {{
          impact: (
            <>
              <ErrorMessage error={removeProject.error ?? simulate.error} />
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
            </>
          ),
          services: (
            <ServiceList projectUrl={projectUrl} services={services} onChange={reloadAll} />
          ),
          links: (
            <DependencyList
              projectUrl={projectUrl}
              services={services}
              dependencies={dependencies}
              onChange={reloadAll}
            />
          ),
          summary: (
            <SummaryPanel
              summary={summary?.version === version ? summary : null}
              isPending={summarize.isPending}
              error={summarize.error}
              onCreate={() => summarize.run()}
              onSelectService={simulate.run}
            />
          ),
        }}
      </Inspector>
    </div>
  );
}
