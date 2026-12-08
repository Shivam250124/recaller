import * as React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { PageSkeleton } from '@/components/feedback/Skeleton';

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  React.useEffect(() => {
    const code = searchParams.get('code');
    const redirectTo = searchParams.get('redirectTo') ?? '/app';
    const safeRedirect =
      redirectTo.startsWith('/') && !redirectTo.startsWith('//') ? redirectTo : '/app';

    if (code) {
      supabase.auth
        .exchangeCodeForSession(code)
        .then(() => navigate(safeRedirect, { replace: true }))
        .catch(() => navigate('/login', { replace: true }));
    } else {
      navigate(safeRedirect, { replace: true });
    }
  }, [navigate, searchParams]);

  return <PageSkeleton />;
}
