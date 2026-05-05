import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/auth-context';
import { Loader2 } from 'lucide-react';

export function ProtectedRoute() {
  const { user, loading, userRole } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  // Сотрудники должны использовать отдельный дашборд
  if (
    userRole === 'employee' &&
    location.pathname.startsWith('/dashboard') &&
    location.pathname !== '/dashboard/requests'
  ) {
    return <Navigate to="/employee-dashboard" replace />;
  }

  return <Outlet />;
}
