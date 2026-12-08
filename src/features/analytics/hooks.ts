import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/features/auth/useSession';
import type { AnalyticsPayload, AnalyticsPeriod } from '@/types/domain';

export function useAnalytics(period: AnalyticsPeriod = '30d', roadmapId: string | null = null) {
  const { user } = useSession();
  return useQuery({
    queryKey: ['analytics', user?.id, period, roadmapId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_analytics', {
        p_period: period,
        p_roadmap_id: roadmapId,
      });
      if (error) throw error;
      return data as unknown as AnalyticsPayload;
    },
    enabled: Boolean(user?.id),
  });
}
