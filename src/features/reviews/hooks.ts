import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AppError } from '@/lib/errors';
import type { SubmitReviewRequest, SubmitReviewResponse } from '@/types/domain';
import { submitReviewRequest } from './api';

export function useSubmitReview() {
  const qc = useQueryClient();

  return useMutation<SubmitReviewResponse, Error, SubmitReviewRequest>({
    mutationFn: async (payload) => {
      try {
        return await submitReviewRequest(payload);
      } catch (err) {
        if (err instanceof AppError && err.code === 'CONCURRENT_UPDATE') {
          await qc.invalidateQueries({ queryKey: ['daily_queue'] });
          await qc.invalidateQueries({ queryKey: ['question_detail', payload.questionId] });
          // Retry once without expectedStateVersion after invalidation
          return await submitReviewRequest({
            ...payload,
            expectedStateVersion: null,
          });
        }
        throw err;
      }
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['daily_queue'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
      qc.invalidateQueries({ queryKey: ['question_detail', variables.questionId] });
      qc.invalidateQueries({ queryKey: ['roadmaps'] });
    },
  });
}
