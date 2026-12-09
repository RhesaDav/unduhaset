import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';

interface ProtectedRouteProps {
  children: ReactNode;
  permission?: string | string[];
}

export function ProtectedRoute({ children, permission }: ProtectedRouteProps) {
  const { isLoading, isAuthenticated, hasPermission } = useAuth();

  const allowed =
    !permission ||
    (Array.isArray(permission)
      ? permission.some((perm) => hasPermission(perm))
      : hasPermission(permission));

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!allowed) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
