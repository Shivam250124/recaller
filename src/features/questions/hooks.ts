import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth/useSession';
import {
  fetchQuestionDetail,
  saveQuestionNote,
  updateProgressStatus,
  upgradePrivateQuestionUrl,
} from './api';

export function useQuestionDetail(questionId: string | undefined) {
  const { user } = useSession();
  return useQuery({
    queryKey: ['question_detail', questionId, user?.id],
    queryFn: () => fetchQuestionDetail(questionId!, user!.id),
    enabled: Boolean(questionId && user?.id),
  });
}

export function useSaveQuestionNote(questionId: string) {
  const { user } = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => saveQuestionNote(user!.id, questionId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['question_detail', questionId] });
    },
  });
}

export function useToggleProgressStatus(questionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ progressId, status }: { progressId: string; status: 'active' | 'suspended' }) =>
      updateProgressStatus(progressId, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['question_detail', questionId] });
      qc.invalidateQueries({ queryKey: ['daily_queue'] });
    },
  });
}

export function useUpgradeQuestionUrl() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ questionId, url }: { questionId: string; url: string }) =>
      upgradePrivateQuestionUrl(questionId, url),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['question_detail'] });
      qc.invalidateQueries({ queryKey: ['roadmap_detail'] });
      qc.invalidateQueries({ queryKey: ['daily_queue'] });
    },
  });
}
