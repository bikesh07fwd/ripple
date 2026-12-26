import { Command } from 'cmdk';
import { LayoutGrid, LogOut, Network } from 'lucide-react';
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useProjects } from '../context/ProjectsContext.jsx';
import { ServiceIcon } from './ServiceIcon.jsx';

// Search for everything, opened with Ctrl+K. Choosing a service opens its
// project and simulates that outage (see ProjectPage).
export function CommandMenu({ open, onOpenChange }) {
  const { projects } = useProjects();
  const { logOut } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    function handleKey(event) {
      if (event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault(); // the browser uses Ctrl+K for its own search
        onOpenChange((current) => !current);
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onOpenChange]);

  function choose(action) {
    onOpenChange(false);
    action();
  }

  return (
    <Command.Dialog
      open={open}
      onOpenChange={onOpenChange}
      label="Search"
      overlayClassName="overlay"
      contentClassName="command"
    >
      <Command.Input placeholder="Find a project, or a service to take down…" />
      <Command.List>
        <Command.Empty>Nothing found.</Command.Empty>
        <Command.Group heading="Projects">
          {projects?.map(({ id, name }) => (
            <Command.Item key={id} value={`project ${name} ${id}`} onSelect={() => choose(() => navigate(`/projects/${id}`))}>
              <Network size={16} aria-hidden="true" /> {name}
            </Command.Item>
          ))}
        </Command.Group>
        <Command.Group heading="Take a service down">
          {projects?.flatMap((project) =>
            project.services.map((service) => (
              <Command.Item
                key={service.id}
                value={`${service.name} ${project.name} ${service.id}`}
                onSelect={() => choose(() => navigate(`/projects/${project.id}?fail=${service.id}`))}
              >
                <ServiceIcon name={service.name} size={16} /> {service.name}
                <span className="command-note">{project.name}</span>
              </Command.Item>
            )),
          )}
        </Command.Group>
        <Command.Group heading="Go to">
          <Command.Item onSelect={() => choose(() => navigate('/projects'))}>
            <LayoutGrid size={16} aria-hidden="true" /> All projects
          </Command.Item>
          <Command.Item onSelect={() => choose(logOut)}>
            <LogOut size={16} aria-hidden="true" /> Log out
          </Command.Item>
        </Command.Group>
      </Command.List>
    </Command.Dialog>
  );
}
