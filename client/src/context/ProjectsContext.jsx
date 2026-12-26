import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../api/client.js';

// Without a provider (in tests) pages still work, with no list.
const ProjectsContext = createContext({ projects: null, error: null, reloadProjects: async () => {} });

// The list of projects is shown in three places: the sidebar, the search and
// the projects page. They share one copy.
export function ProjectsProvider({ children }) {
  const [projects, setProjects] = useState(null); // null = not loaded yet
  const [error, setError] = useState(null);

  const reloadProjects = useCallback(async () => {
    try {
      setProjects((await api.get('/overview')).projects);
      setError(null);
    } catch (thrown) {
      setError(thrown);
    }
  }, []);

  useEffect(() => {
    reloadProjects();
  }, [reloadProjects]);

  return (
    <ProjectsContext.Provider value={{ projects, error, reloadProjects }}>
      {children}
    </ProjectsContext.Provider>
  );
}

export function useProjects() {
  return useContext(ProjectsContext);
}
