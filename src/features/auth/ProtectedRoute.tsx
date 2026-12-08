import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { PageSkeleton } from '@/components/feedback/Skeleton';
import { useSession } from './useSession';

export function ProtectedRoute() {
  const { session, isLoading } = useSession();
  const location = useLocation();

  if (isLoading) {
    return <PageSkeleton />;
  }

  if (!session) {
    const redirectTo = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?redirectTo=${redirectTo}`} replace />;
  }

  return <Outlet />;
}
