import { supabase } from '@/lib/supabase';
import { normalizeQuestionUrl } from '@/lib/validation';
import type { Database, Json } from '@/types/database.types';
import type { ParsedTopic } from '@/features/importer/classify';

export type RoadmapRow = Database['public']['Tables']['roadmaps']['Row'];
export type TopicRow = Database['public']['Tables']['roadmap_topics']['Row'];

export interface RoadmapWithCounts extends RoadmapRow {
  totalQuestions: number;
  solvedQuestions: number;
}

export interface TopicQuestionItem {
  membershipId: string;
  position: number;
  questionId: string;
  title: string;
  baseTitle: string;
  slug: string | null;
  externalId: string | null;
  canonicalUrl: string | null;
  baseUrl: string | null;
  tags: string[];
  metadataSource: string;
  isPrivate: boolean;
  progress: {
    id: string;
    status: 'active' | 'suspended';
    firstSolvedAt: string | null;
    dueAt: string | null;
    reps: number;
    lapses: number;
    cardState: string | null;
    stateVersion: number;
  } | null;
}

export interface RoadmapTopicDetail extends TopicRow {
  questions: TopicQuestionItem[];
}

export interface RoadmapDetail {
  roadmap: RoadmapRow;
  topics: RoadmapTopicDetail[];
}

export async function fetchRoadmaps(userId: string): Promise<RoadmapWithCounts[]> {
  const { data: roadmaps, error } = await supabase
    .from('roadmaps')
    .select('*')
    .eq('user_id', userId)
    .order('is_archived', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) throw error;
  if (!roadmaps || roadmaps.length === 0) return [];

  const roadmapIds = roadmaps.map((r) => r.id);
  const { data: memberships, error: memErr } = await supabase
    .from('roadmap_questions')
    .select('roadmap_id, question_id')
    .in('roadmap_id', roadmapIds);
  if (memErr) throw memErr;

  const { data: solvedProgress, error: progErr } = await supabase
    .from('user_question_progress')
    .select('question_id, first_solved_at')
    .eq('user_id', userId)
    .not('first_solved_at', 'is', null);
  if (progErr) throw progErr;

  const solvedSet = new Set((solvedProgress ?? []).map((p) => p.question_id));

  return roadmaps.map((r) => {
    const rMems = (memberships ?? []).filter((m) => m.roadmap_id === r.id);
    const solvedCount = rMems.filter((m) => solvedSet.has(m.question_id)).length;
    return {
      ...r,
      totalQuestions: rMems.length,
      solvedQuestions: solvedCount,
    };
  });
}

export async function fetchRoadmapDetail(
  roadmapId: string,
  userId: string,
): Promise<RoadmapDetail | null> {
  const { data: roadmap, error } = await supabase
    .from('roadmaps')
    .select('*')
    .eq('id', roadmapId)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  if (!roadmap) return null;

  const { data: topics, error: tErr } = await supabase
    .from('roadmap_topics')
    .select('*')
    .eq('roadmap_id', roadmapId)
    .order('position', { ascending: true });
  if (tErr) throw tErr;

  const { data: memberships, error: mErr } = await supabase
    .from('roadmap_questions')
    .select(
      'id, topic_id, question_id, position, custom_title, custom_url, tags, questions(id, title, slug, external_id, canonical_url, metadata_source, created_by)',
    )
    .eq('roadmap_id', roadmapId)
    .order('position', { ascending: true });
  if (mErr) throw mErr;

  const qIds = (memberships ?? []).map((m) => m.question_id);
  const progressMap = new Map<string, TopicQuestionItem['progress']>();

  if (qIds.length > 0) {
    const { data: progs, error: pErr } = await supabase
      .from('user_question_progress')
      .select(
        'id, question_id, status, first_solved_at, due_at, reps, lapses, card_state, state_version',
      )
      .eq('user_id', userId)
      .in('question_id', qIds);
    if (pErr) throw pErr;

    for (const p of progs ?? []) {
      progressMap.set(p.question_id, {
        id: p.id,
        status: p.status,
        firstSolvedAt: p.first_solved_at,
        dueAt: p.due_at,
        reps: p.reps,
        lapses: p.lapses,
        cardState: p.card_state,
        stateVersion: p.state_version,
      });
    }
  }

  const topicDetails: RoadmapTopicDetail[] = (topics ?? []).map((t) => {
    const items: TopicQuestionItem[] = (memberships ?? [])
      .filter((m) => m.topic_id === t.id)
      .map((m) => {
        const q = m.questions as unknown as {
          id: string;
          title: string;
          slug: string | null;
          external_id: string | null;
          canonical_url: string | null;
          metadata_source: string;
          created_by: string | null;
        };
        return {
          membershipId: m.id,
          position: m.position,
          questionId: q.id,
          title: m.custom_title ?? q.title,
          baseTitle: q.title,
          slug: q.slug,
          externalId: q.external_id,
          canonicalUrl:
            m.custom_url !== null ? (m.custom_url === '' ? null : m.custom_url) : q.canonical_url,
          baseUrl: q.canonical_url,
          tags: m.tags ?? [],
          metadataSource: q.metadata_source,
          isPrivate: q.created_by !== null,
          progress: progressMap.get(q.id) ?? null,
        };
      });
    return { ...t, questions: items };
  });

  return { roadmap, topics: topicDetails };
}

export async function createBlankRoadmap(
  userId: string,
  name: string,
  description: string,
): Promise<string> {
  const { count } = await supabase
    .from('roadmaps')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('is_archived', false);

  if ((count ?? 0) >= 100) {
    throw new Error('LIMIT_EXCEEDED: Maximum of 100 active roadmaps reached.');
  }

  const { data, error } = await supabase
    .from('roadmaps')
    .insert({ user_id: userId, name: name.trim(), description: description.trim() || null })
    .select('id')
    .single();
  if (error) throw error;
  return data.id;
}

export async function updateRoadmapMeta(
  roadmapId: string,
  payload: { name?: string; description?: string | null; is_archived?: boolean },
): Promise<void> {
  const { error } = await supabase.from('roadmaps').update(payload).eq('id', roadmapId);
  if (error) throw error;
}

export async function deleteRoadmap(roadmapId: string): Promise<void> {
  const { error } = await supabase.from('roadmaps').delete().eq('id', roadmapId);
  if (error) throw error;
}

export async function createTopic(
  roadmapId: string,
  name: string,
  position: number,
): Promise<void> {
  const { error } = await supabase
    .from('roadmap_topics')
    .insert({ roadmap_id: roadmapId, name: name.trim(), position });
  if (error) throw error;
}

export async function renameTopic(topicId: string, name: string): Promise<void> {
  const { error } = await supabase
    .from('roadmap_topics')
    .update({ name: name.trim() })
    .eq('id', topicId);
  if (error) throw error;
}

export async function deleteTopic(topicId: string): Promise<void> {
  const { error } = await supabase.from('roadmap_topics').delete().eq('id', topicId);
  if (error) throw error;
}

export async function reorderTopicsRpc(roadmapId: string, topicIds: string[]): Promise<void> {
  const { error } = await supabase.rpc('reorder_topics', {
    p_roadmap_id: roadmapId,
    p_topic_ids: topicIds,
  });
  if (error) throw error;
}

export async function reorderQuestionsRpc(
  topicId: string,
  questionIds: string[],
  targetTopicId?: string,
): Promise<void> {
  const { error } = await supabase.rpc('reorder_questions', {
    p_topic_id: topicId,
    p_question_ids: questionIds,
    p_target_topic_id: targetTopicId ?? null,
  });
  if (error) throw error;
}

export async function reorderRoadmapQuestionsRpc(
  topicId: string,
  membershipIds: string[],
  targetTopicId?: string,
): Promise<void> {
  const { error } = await supabase.rpc('reorder_roadmap_questions', {
    p_topic_id: topicId,
    p_membership_ids: membershipIds,
    p_target_topic_id: targetTopicId ?? null,
  });
  if (error) throw error;
}

export async function addQuestionToRoadmapRpc(params: {
  roadmapId: string;
  topicId: string;
  title: string;
  url?: string;
  externalId?: string;
  insertAtIndex?: number;
  existingMembershipIds?: string[];
}): Promise<string> {
  const parsedUrl = params.url ? normalizeQuestionUrl(params.url) : null;
  const { data, error } = await supabase.rpc('add_question_to_roadmap', {
    p_roadmap_id: params.roadmapId,
    p_topic_id: params.topicId,
    p_title: params.title,
    p_url: parsedUrl?.platform === 'leetcode' ? parsedUrl.canonicalUrl : null,
    p_external_id: params.externalId || null,
  });
  if (error) throw error;

  if (parsedUrl?.platform === 'geeksforgeeks') {
    const { error: urlErr } = await supabase
      .from('roadmap_questions')
      .update({ custom_url: parsedUrl.canonicalUrl })
      .eq('id', data);
    if (urlErr) throw urlErr;
  }

  if (
    params.insertAtIndex !== undefined &&
    params.existingMembershipIds &&
    params.insertAtIndex >= 0 &&
    params.insertAtIndex < params.existingMembershipIds.length
  ) {
    const nextOrder = [...params.existingMembershipIds];
    nextOrder.splice(params.insertAtIndex, 0, data);
    await reorderRoadmapQuestionsRpc(params.topicId, nextOrder);
  }

  return data;
}

export async function updateRoadmapQuestion(
  membershipId: string,
  patch: {
    customTitle?: string | null;
    customUrl?: string | null;
    tags?: string[];
  },
): Promise<void> {
  const payload: Database['public']['Tables']['roadmap_questions']['Update'] = {};
  if (patch.customTitle !== undefined) {
    payload.custom_title = patch.customTitle;
  }
  if (patch.customUrl !== undefined) {
    payload.custom_url = patch.customUrl;
  }
  if (patch.tags !== undefined) {
    payload.tags = patch.tags;
  }
  if (Object.keys(payload).length === 0) return;

  const { error } = await supabase.from('roadmap_questions').update(payload).eq('id', membershipId);
  if (error) throw error;
}

export async function removeQuestionFromRoadmap(membershipId: string): Promise<void> {
  const { error } = await supabase.from('roadmap_questions').delete().eq('id', membershipId);
  if (error) throw error;
}

export async function saveImportedRoadmapRpc(
  name: string,
  description: string,
  topics: ParsedTopic[],
): Promise<string> {
  const payload = topics.map((t) => ({
    name: t.name,
    questions: t.questions.map((q) => ({
      title: q.title,
      externalId: q.externalId,
      slug: q.slug,
      canonicalUrl: q.canonicalUrl,
    })),
  }));

  const { data, error } = await supabase.rpc('save_imported_roadmap', {
    p_name: name,
    p_description: description || null,
    p_topics: payload as unknown as Json,
  });
  if (error) throw error;
  return data;
}
