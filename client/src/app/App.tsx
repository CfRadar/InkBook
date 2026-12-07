import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { setLocalJson } from '../lib/local-cache';
import { AuthPage } from '../features/auth/AuthPage';
import { ProtectedRoute } from '../features/auth/ProtectedRoute';
import { NotebookShell } from './NotebookShell';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    },
  },
});

if (typeof window !== 'undefined') {
  queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'success') return;
    const key = event.query.queryKey[0];
    if (key === 'tree' && event.query.state.data) {
      setLocalJson('tree', event.query.state.data);
    } else if (key === 'settings' && event.query.state.data) {
      setLocalJson('settings', event.query.state.data);
    }
  });
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<AuthPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <NotebookShell />
              </ProtectedRoute>
            }
          />
          <Route
            path="/s/:subjectId"
            element={
              <ProtectedRoute>
                <NotebookShell />
              </ProtectedRoute>
            }
          />
          <Route
            path="/s/:subjectId/u/:unitId"
            element={
              <ProtectedRoute>
                <NotebookShell />
              </ProtectedRoute>
            }
          />
          <Route
            path="/s/:subjectId/u/:unitId/t/:topicId"
            element={
              <ProtectedRoute>
                <NotebookShell />
              </ProtectedRoute>
            }
          />
          <Route
            path="/shared/:ownerId"
            element={
              <ProtectedRoute>
                <NotebookShell isSharedRoute />
              </ProtectedRoute>
            }
          />
          <Route
            path="/shared/:ownerId/s/:subjectId"
            element={
              <ProtectedRoute>
                <NotebookShell isSharedRoute />
              </ProtectedRoute>
            }
          />
          <Route
            path="/shared/:ownerId/s/:subjectId/u/:unitId"
            element={
              <ProtectedRoute>
                <NotebookShell isSharedRoute />
              </ProtectedRoute>
            }
          />
          <Route
            path="/shared/:ownerId/s/:subjectId/u/:unitId/t/:topicId"
            element={
              <ProtectedRoute>
                <NotebookShell isSharedRoute />
              </ProtectedRoute>
            }
          />
          <Route
            path="/shared/t/:topicId"
            element={
              <ProtectedRoute>
                <NotebookShell isSharedRoute />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
