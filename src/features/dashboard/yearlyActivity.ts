import { useQuery } from '@tanstack/react-query';
import { subDays } from 'date-fns';
import { formatInTimeZone } from 'date-fns-tz';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/features/auth/useSession';

export interface YearlyActivityDay {
  date: string;
  count: number;
}

export interface YearlyActivitySummary {
  days: YearlyActivityDay[];
  totalActiveDays: number;
  longestStreakInYear: number;
}

export function computeYearlyActivity(
  rows: Array<{ reviewed_at: string; question_id: string }>,
  timezone: string,
  now = new Date(),
): YearlyActivitySummary {
  const tz = timezone || 'UTC';
  const dayQuestionMap = new Map<string, Set<string>>();

  for (const row of rows) {
    const localDate = formatInTimeZone(new Date(row.reviewed_at), tz, 'yyyy-MM-dd');
    let set = dayQuestionMap.get(localDate);
    if (!set) {
      set = new Set<string>();
      dayQuestionMap.set(localDate, set);
    }
    // Deduplicate same question on the same local day
    set.add(row.question_id);
  }

  const days: YearlyActivityDay[] = [];
  let totalActiveDays = 0;
  let longestStreakInYear = 0;
  let runningStreak = 0;

  for (let offset = 364; offset >= 0; offset--) {
    const d = subDays(now, offset);
    const dateStr = formatInTimeZone(d, tz, 'yyyy-MM-dd');
    const count = dayQuestionMap.get(dateStr)?.size ?? 0;
    days.push({ date: dateStr, count });

    if (count > 0) {
      totalActiveDays++;
      runningStreak++;
      if (runningStreak > longestStreakInYear) {
        longestStreakInYear = runningStreak;
      }
    } else {
      runningStreak = 0;
    }
  }

  return { days, totalActiveDays, longestStreakInYear };
}

export function useYearlyActivity(timezone: string) {
  const { user } = useSession();

  return useQuery({
    queryKey: ['yearly_activity', user?.id, timezone],
    queryFn: async () => {
      const since = subDays(new Date(), 366).toISOString();
      const { data, error } = await supabase
        .from('review_history')
        .select('reviewed_at, question_id')
        .eq('user_id', user!.id)
        .gte('reviewed_at', since)
        .order('reviewed_at', { ascending: true });

      if (error) throw error;
      return computeYearlyActivity(data ?? [], timezone);
    },
    enabled: Boolean(user?.id),
  });
}
