import { supabase } from '@/lib/supabase';
import { normalizeLeetCodeUrl } from '@/lib/validation';
import type { Database } from '@/types/database.types';

export type QuestionRow = Database['public']['Tables']['questions']['Row'];
export type ProgressRow = Database['public']['Tables']['user_question_progress']['Row'];
export type ReviewHistoryRow = Database['public']['Tables']['review_history']['Row'];

export interface QuestionDetailData {
  question: QuestionRow;
  progress: ProgressRow | null;
  history: ReviewHistoryRow[];
  note: string;
}

export async function fetchQuestionDetail(
  questionId: string,
  userId: string,
): Promise<QuestionDetailData | null> {
  const { data: question, error } = await supabase
    .from('questions')
    .select('*')
    .eq('id', questionId)
    .maybeSingle();

  if (error) throw error;
  if (!question) return null;

  const [{ data: progress }, { data: history }, { data: noteRow }] = await Promise.all([
    supabase
      .from('user_question_progress')
      .select('*')
      .eq('user_id', userId)
      .eq('question_id', questionId)
      .maybeSingle(),
    supabase
      .from('review_history')
      .select('*')
      .eq('user_id', userId)
      .eq('question_id', questionId)
      .order('reviewed_at', { ascending: false }),
    supabase
      .from('question_notes')
      .select('body')
      .eq('user_id', userId)
      .eq('question_id', questionId)
      .maybeSingle(),
  ]);

  return {
    question,
    progress: progress ?? null,
    history: history ?? [],
    note: noteRow?.body ?? '',
  };
}

export async function saveQuestionNote(
  userId: string,
  questionId: string,
  body: string,
): Promise<void> {
  const { error } = await supabase.from('question_notes').upsert(
    {
      user_id: userId,
      question_id: questionId,
      body,
    },
    { onConflict: 'user_id,question_id' },
  );
  if (error) throw error;
}

export async function updateProgressStatus(
  progressId: string,
  status: 'active' | 'suspended',
): Promise<void> {
  const { error } = await supabase
    .from('user_question_progress')
    .update({ status })
    .eq('id', progressId);
  if (error) throw error;
}

export async function upgradePrivateQuestionUrl(
  questionId: string,
  rawUrl: string,
): Promise<string> {
  const norm = normalizeLeetCodeUrl(rawUrl);
  if (!norm) {
    throw new Error('Enter a valid LeetCode problem URL.');
  }
  const { data, error } = await supabase.rpc('upgrade_private_question_to_shared', {
    p_question_id: questionId,
    p_slug: norm.slug,
    p_external_id: null,
    p_canonical_url: norm.canonicalUrl,
  });
  if (error) throw error;
  return data;
}
