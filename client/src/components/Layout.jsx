import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export function Layout({ children }) {
  const { user, logOut } = useAuth();

  return (
    <>
      <header className="topbar">
        <Link to="/projects" className="brand">
          Ripple
        </Link>
        <span className="topbar-user">{user.email}</span>
        <button type="button" className="button-quiet" onClick={logOut}>
          Log out
        </button>
      </header>
      <main className="page">{children}</main>
    </>
  );
}
