import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import { Layout } from './components/Layout.jsx';
import { useAuth } from './context/AuthContext.jsx';
import { ProjectsProvider } from './context/ProjectsContext.jsx';
import { ImportPage } from './pages/ImportPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { ProjectPage } from './pages/ProjectPage.jsx';
import { ProjectsPage } from './pages/ProjectsPage.jsx';

// The key gives every project a fresh page, so nothing of the last one is left.
function OpenProject() {
  const { projectId } = useParams();
  return <ProjectPage key={projectId} />;
}

export function App() {
  const { user } = useAuth();

  // Logged out (or session expired): every URL shows the login page.
  if (!user) return <LoginPage />;

  return (
    <ProjectsProvider>
      <Layout>
        <Routes>
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:projectId" element={<OpenProject />} />
          <Route path="/projects/:projectId/import" element={<ImportPage />} />
          <Route path="*" element={<Navigate to="/projects" replace />} />
        </Routes>
      </Layout>
    </ProjectsProvider>
  );
}
