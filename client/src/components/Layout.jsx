import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Brand } from './Brand.jsx';

export function Layout({ children }) {
  const { user, logOut } = useAuth();

  return (
    <>
      <header className="topbar">
        <Link to="/projects">
          <Brand />
        </Link>
        <span className="topbar-user">{user.email}</span>
        <button type="button" className="topbar-button" onClick={logOut}>
          Log out
        </button>
      </header>
      <main className="page">{children}</main>
    </>
  );
}
