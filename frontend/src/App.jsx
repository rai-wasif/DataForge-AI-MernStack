import { Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./components/AppShell";
import Loader from "./components/Loader";
import { useAuth } from "./hooks/useAuth";
import AuthPage from "./pages/AuthPage";
import ChatPage from "./pages/ChatPage";
import Dashboard from "./pages/Dashboard";
import EdaPage from "./pages/EdaPage";
import ExportPage from "./pages/ExportPage";
import ResultsPage from "./pages/ResultsPage";
import TrainPage from "./pages/TrainPage";
import UploadPage from "./pages/UploadPage";

function RequireAuth({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <Loader label="Starting workspace" />;
  if (!isAuthenticated) return <Navigate to="/auth" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/auth" element={<AuthPage />} />
      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/projects/:projectId/upload" element={<UploadPage />} />
        <Route path="/projects/:projectId/eda" element={<EdaPage />} />
        <Route path="/projects/:projectId/train" element={<TrainPage />} />
        <Route path="/projects/:projectId/results" element={<ResultsPage />} />
        <Route path="/projects/:projectId/export" element={<ExportPage />} />
        <Route path="/projects/:projectId/chat" element={<ChatPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
