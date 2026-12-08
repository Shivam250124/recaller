import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/features/auth/useSession';
import type { DailyQueuePayload } from '@/types/domain';

export function useDailyQueue() {
  const { user } = useSession();
  return useQuery({
    queryKey: ['daily_queue', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_daily_queue', {});
      if (error) throw error;
      return data as unknown as DailyQueuePayload;
    },
    enabled: Boolean(user?.id),
  });
}
