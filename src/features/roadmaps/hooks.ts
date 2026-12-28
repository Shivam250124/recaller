import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth/useSession';
import {
  addQuestionToRoadmapRpc,
  createBlankRoadmap,
  createTopic,
  deleteRoadmap,
  deleteTopic,
  fetchRoadmapDetail,
  fetchRoadmaps,
  removeQuestionFromRoadmap,
  renameTopic,
  reorderRoadmapQuestionsRpc,
  reorderTopicsRpc,
  saveImportedRoadmapRpc,
  updateRoadmapMeta,
  updateRoadmapQuestion,
} from './api';
import type { ParsedTopic } from '@/features/importer/classify';

export function useRoadmaps() {
  const { user } = useSession();
  return useQuery({
    queryKey: ['roadmaps', user?.id],
    queryFn: () => fetchRoadmaps(user!.id),
    enabled: Boolean(user?.id),
  });
}

export function useRoadmapDetail(roadmapId: string | undefined) {
  const { user } = useSession();
  return useQuery({
    queryKey: ['roadmap_detail', roadmapId, user?.id],
    queryFn: () => fetchRoadmapDetail(roadmapId!, user!.id),
    enabled: Boolean(roadmapId && user?.id),
  });
}

export function useCreateBlankRoadmap() {
  const { user } = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ name, description }: { name: string; description: string }) =>
      createBlankRoadmap(user!.id, name, description),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['roadmaps'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}

export function useSaveImportedRoadmap() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      name,
      description,
      topics,
    }: {
      name: string;
      description: string;
      topics: ParsedTopic[];
    }) => saveImportedRoadmapRpc(name, description, topics),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['roadmaps'] });
      qc.invalidateQueries({ queryKey: ['daily_queue'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}

export function useUpdateRoadmapMeta(roadmapId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { name?: string; description?: string | null; is_archived?: boolean }) =>
      updateRoadmapMeta(roadmapId, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['roadmaps'] });
      qc.invalidateQueries({ queryKey: ['roadmap_detail', roadmapId] });
      qc.invalidateQueries({ queryKey: ['daily_queue'] });
    },
  });
}

export function useDeleteRoadmap() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (roadmapId: string) => deleteRoadmap(roadmapId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['roadmaps'] });
      qc.invalidateQueries({ queryKey: ['daily_queue'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}

export function useTopicMutations(roadmapId: string) {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['roadmap_detail', roadmapId] });
    qc.invalidateQueries({ queryKey: ['roadmaps'] });
    qc.invalidateQueries({ queryKey: ['daily_queue'] });
  };

  return {
    create: useMutation({
      mutationFn: ({ name, position }: { name: string; position: number }) =>
        createTopic(roadmapId, name, position),
      onSuccess: invalidate,
    }),
    rename: useMutation({
      mutationFn: ({ topicId, name }: { topicId: string; name: string }) =>
        renameTopic(topicId, name),
      onSuccess: invalidate,
    }),
    remove: useMutation({
      mutationFn: (topicId: string) => deleteTopic(topicId),
      onSuccess: invalidate,
    }),
    reorder: useMutation({
      mutationFn: (topicIds: string[]) => reorderTopicsRpc(roadmapId, topicIds),
      onSuccess: invalidate,
    }),
    addQuestion: useMutation({
      mutationFn: (params: {
        topicId: string;
        title: string;
        url?: string;
        externalId?: string;
        insertAtIndex?: number;
        existingMembershipIds?: string[];
      }) => addQuestionToRoadmapRpc({ roadmapId, ...params }),
      onSuccess: invalidate,
    }),
    removeQuestion: useMutation({
      mutationFn: (membershipId: string) => removeQuestionFromRoadmap(membershipId),
      onSuccess: invalidate,
    }),
    updateQuestion: useMutation({
      mutationFn: ({
        membershipId,
        patch,
      }: {
        membershipId: string;
        patch: { customTitle?: string | null; customUrl?: string | null; tags?: string[] };
      }) => updateRoadmapQuestion(membershipId, patch),
      onSuccess: invalidate,
    }),
    reorderQuestions: useMutation({
      mutationFn: ({
        topicId,
        membershipIds,
        targetTopicId,
      }: {
        topicId: string;
        membershipIds: string[];
        targetTopicId?: string;
      }) => reorderRoadmapQuestionsRpc(topicId, membershipIds, targetTopicId),
      onSuccess: invalidate,
    }),
  };
}
