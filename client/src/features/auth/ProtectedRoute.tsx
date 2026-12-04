import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useMe } from './auth-api';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { data: user, isLoading } = useMe();

  if (isLoading) {
    return (
      <div className="min-h-screen paper-plain flex items-center justify-center">
        <div className="ink-text text-2xl text-ink-blue">Opening notebook...</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}
