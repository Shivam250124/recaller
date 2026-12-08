import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth/useSession';
import {
  fetchProfile,
  fetchUserSettings,
  updateDefaultWorkloadMode,
  updateUserSettingsAndProfile,
} from './api';
import type { WorkloadMode } from '@/types/domain';

export function useUserSettings() {
  const { user } = useSession();
  return useQuery({
    queryKey: ['user_settings', user?.id],
    queryFn: () => fetchUserSettings(user!.id),
    enabled: Boolean(user?.id),
  });
}

export function useProfile() {
  const { user } = useSession();
  return useQuery({
    queryKey: ['profile', user?.id],
    queryFn: () => fetchProfile(user!.id),
    enabled: Boolean(user?.id),
  });
}

export function useUpdateSettings() {
  const { user } = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Parameters<typeof updateUserSettingsAndProfile>[1]) =>
      updateUserSettingsAndProfile(user!.id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['user_settings', user?.id] });
      qc.invalidateQueries({ queryKey: ['profile', user?.id] });
      qc.invalidateQueries({ queryKey: ['daily_queue'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}

export function useSaveDefaultWorkloadMode() {
  const { user } = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (mode: WorkloadMode) => updateDefaultWorkloadMode(user!.id, mode),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['user_settings', user?.id] });
      qc.invalidateQueries({ queryKey: ['daily_queue'] });
    },
  });
}
