import { Plus } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { ErrorMessage } from '../components/ErrorMessage.jsx';
import { Loading } from '../components/Loading.jsx';
import { ProjectCard } from '../components/ProjectCard.jsx';
import { useProjects } from '../context/ProjectsContext.jsx';
import { useAction } from '../hooks/useAction.js';

export function ProjectsPage() {
  const navigate = useNavigate();
  const { projects, error, reloadProjects } = useProjects();
  const [name, setName] = useState('');

  const create = useAction(async () => {
    const { project } = await api.post('/projects', { name });
    reloadProjects();
    navigate(`/projects/${project.id}`);
  });

  function handleSubmit(event) {
    event.preventDefault();
    create.run();
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Projects</h1>
          <p className="muted">One project for each app or system you want to map.</p>
        </div>
        <form className="create-form" onSubmit={handleSubmit}>
          <input
            aria-label="Name of the new project"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Name of your app"
            maxLength={100}
            required
          />
          <button type="submit" className="button-primary" disabled={create.isPending}>
            <Plus size={16} aria-hidden="true" />
            {create.isPending ? 'Creating…' : 'Create project'}
          </button>
        </form>
      </div>
      <ErrorMessage error={create.error} />

      <ErrorMessage error={error} onRetry={reloadProjects} />
      {!projects && !error && <Loading text="Loading projects…" />}
      {projects?.length === 0 && (
        <section className="empty-project">
          <h2>You have no projects yet</h2>
          <ol className="steps">
            <li>Create a project above and give it the name of your app.</li>
            <li>Add its services: scan a GitHub repository or a folder, paste a compose file, or type them in.</li>
            <li>Click a service in the graph to see what else breaks when it fails.</li>
          </ol>
        </section>
      )}
      <ul className="project-grid">
        {projects?.map((project, index) => (
          <motion.li
            key={project.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(index, 8) * 0.05 }}
          >
            <ProjectCard project={project} />
          </motion.li>
        ))}
      </ul>
    </div>
  );
}
