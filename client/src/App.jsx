import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout.jsx';
import { useAuth } from './context/AuthContext.jsx';
import { ImportPage } from './pages/ImportPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { ProjectPage } from './pages/ProjectPage.jsx';
import { ProjectsPage } from './pages/ProjectsPage.jsx';

export function App() {
  const { user } = useAuth();

  // Logged out (or session expired): every URL shows the login page.
  if (!user) return <LoginPage />;

  return (
    <Layout>
      <Routes>
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/projects/:projectId" element={<ProjectPage />} />
        <Route path="/projects/:projectId/import" element={<ImportPage />} />
        <Route path="*" element={<Navigate to="/projects" replace />} />
      </Routes>
    </Layout>
  );
}
