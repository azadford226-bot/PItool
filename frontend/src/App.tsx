import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import PIPlanningPage from './pages/PIPlanningPage';
import SprintPlanningPage from './pages/SprintPlanningPage';
import ProgramBoardPage from './pages/ProgramBoardPage';
import IntegrationsPage from './pages/IntegrationsPage';
import AdminPage from './pages/AdminPage';
import Layout from './components/Layout';

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <div>Loading...</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <PrivateRoute>
            <Layout />
          </PrivateRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="pi" element={<Navigate to="/" replace />} />
        <Route path="pi/:piId" element={<PIPlanningPage />} />
        <Route path="sprint/:iterationId" element={<SprintPlanningPage />} />
        <Route path="program-board" element={<Navigate to="/" replace />} />
        <Route path="program-board/:piId" element={<ProgramBoardPage />} />
        <Route path="integrations" element={<IntegrationsPage />} />
        <Route path="admin" element={<AdminPage />} />
      </Route>
    </Routes>
  );
}

export default App;

