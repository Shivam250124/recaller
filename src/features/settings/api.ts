import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database.types';

export type UserSettingsRow = Database['public']['Tables']['user_settings']['Row'];
export type ProfileRow = Database['public']['Tables']['profiles']['Row'];

export async function fetchUserSettings(userId: string): Promise<UserSettingsRow> {
  const { data, error } = await supabase
    .from('user_settings')
    .select('*')
    .eq('user_id', userId)
    .single();
  if (error) throw error;
  return data;
}

export async function fetchProfile(userId: string): Promise<ProfileRow> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single();
  if (error) throw error;
  return data;
}

export async function updateUserSettingsAndProfile(
  userId: string,
  payload: {
    display_name: string;
    timezone: string;
    max_new_per_day: number;
    max_reviews_per_day: number;
    workload_mode: 'standard' | 'light' | 'bare_minimum';
    desired_retention: number;
  },
): Promise<void> {
  const { error: profileErr } = await supabase
    .from('profiles')
    .update({ display_name: payload.display_name })
    .eq('id', userId);
  if (profileErr) throw profileErr;

  const { error: settingsErr } = await supabase
    .from('user_settings')
    .update({
      timezone: payload.timezone,
      max_new_per_day: payload.max_new_per_day,
      max_reviews_per_day: payload.max_reviews_per_day,
      workload_mode: payload.workload_mode,
      desired_retention: payload.desired_retention,
    })
    .eq('user_id', userId);
  if (settingsErr) throw settingsErr;
}

export async function updateDefaultWorkloadMode(
  userId: string,
  workloadMode: 'standard' | 'light' | 'bare_minimum',
): Promise<void> {
  const { error } = await supabase
    .from('user_settings')
    .update({ workload_mode: workloadMode })
    .eq('user_id', userId);
  if (error) throw error;
}
