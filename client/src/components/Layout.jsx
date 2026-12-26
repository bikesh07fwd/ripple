import { LayoutGrid, LogOut, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Toaster } from 'sonner';
import { useAuth } from '../context/AuthContext.jsx';
import { useProjects } from '../context/ProjectsContext.jsx';
import { Brand } from './Brand.jsx';
import { CommandMenu } from './CommandMenu.jsx';

export function Layout({ children }) {
  const { user, logOut } = useAuth();
  const { projects } = useProjects();
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  return (
    <div className="shell">
      <aside className="sidebar">
        <Link to="/projects" className="sidebar-brand">
          <Brand />
        </Link>
        <button type="button" className="search-button" onClick={() => setIsSearchOpen(true)}>
          <Search size={16} aria-hidden="true" />
          <span>Search</span>
          <kbd>Ctrl K</kbd>
        </button>

        <nav className="sidebar-nav" aria-label="Projects">
          <NavLink to="/projects" end>
            <LayoutGrid size={16} aria-hidden="true" /> All projects
          </NavLink>
          <ul>
            {projects?.map(({ id, name, services }) => (
              <li key={id}>
                <NavLink to={`/projects/${id}`} title={name}>
                  <span className="sidebar-name">{name}</span>
                  <span className="sidebar-count">{services.length}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="sidebar-user">
          <span title={user.email}>{user.email}</span>
          <button type="button" className="button-quiet" onClick={logOut}>
            <LogOut size={15} aria-hidden="true" /> Log out
          </button>
        </div>
      </aside>

      <main className="main">{children}</main>
      <CommandMenu open={isSearchOpen} onOpenChange={setIsSearchOpen} />
      <Toaster theme="dark" position="bottom-center" />
    </div>
  );
}
