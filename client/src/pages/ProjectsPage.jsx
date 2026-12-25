import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { ErrorMessage } from '../components/ErrorMessage.jsx';
import { Loading } from '../components/Loading.jsx';
import { useAction } from '../hooks/useAction.js';

export function ProjectsPage() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState(null); // null = not loaded yet
  const [name, setName] = useState('');

  const load = useAction(async () => {
    const data = await api.get('/projects');
    setProjects(data.projects);
  });
  const create = useAction(async () => {
    const { project } = await api.post('/projects', { name });
    navigate(`/projects/${project.id}`);
  });

  useEffect(() => {
    load.run();
  }, []); // once, when the page opens

  function handleSubmit(event) {
    event.preventDefault();
    create.run();
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Projects</h1>
          <p className="muted">One project for each app or system you want to map.</p>
        </div>
      </div>

      <form className="card" onSubmit={handleSubmit}>
        <div className="form-row">
          <label>
            New project
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Online shop"
              maxLength={100}
              required
            />
          </label>
          <button type="submit" className="button-primary" disabled={create.isPending}>
            {create.isPending ? 'Creating…' : 'Create project'}
          </button>
        </div>
        <ErrorMessage error={create.error} />
      </form>

      <ErrorMessage error={load.error} onRetry={load.run} />
      {!projects && !load.error && <Loading text="Loading projects…" />}
      {projects?.length === 0 && (
        <section className="card">
          <h2>You have no projects yet</h2>
          <ol className="steps">
            <li>Create a project above and give it the name of your app.</li>
            <li>Add its services: scan a folder or GitHub repository, paste a compose file, or type them in.</li>
            <li>Click a service in the graph to see what else breaks when it fails.</li>
          </ol>
        </section>
      )}
      {projects?.length > 0 && (
        <ul className="project-list">
          {projects.map((project) => (
            <li key={project.id}>
              <Link to={`/projects/${project.id}`}>
                <strong>{project.name}</strong>
                <span className="muted small">Open the map</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
