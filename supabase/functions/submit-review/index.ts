import { createClient } from 'npm:@supabase/supabase-js@2.47.10';
import { z } from 'npm:zod@3.24.1';
import { type Card } from 'npm:ts-fsrs@6.0.1';
import { getCorsHeaders } from '../_shared/cors.ts';
import { jsonError } from '../_shared/errors.ts';
import { getSecretKey, verifyBearerJwt } from '../_shared/auth.ts';
import {
  FSRS_LIB_VERSION,
  FSRS_MODEL_VERSION,
  fromDbRating,
  scheduleReview,
  toDbRating,
} from '../_shared/fsrs.ts';

const MAX_BODY_BYTES = 16 * 1024;
const HOURLY_RATE_LIMIT = 120;

const SubmitReviewSchema = z.object({
  questionId: z.string().uuid(),
  progressId: z.string().uuid().nullable(),
  eventType: z.enum(['initial_solve', 'review']),
  rating: z.enum(['Again', 'Hard', 'Good', 'Easy']),
  elapsedSeconds: z.number().int().min(0).max(36000).nullable().optional(),
  usedHint: z.boolean().optional().default(false),
  viewedSolution: z.boolean().optional().default(false),
  notes: z.string().max(2000).nullable().optional(),
  idempotencyKey: z.string().min(8).max(128),
  expectedStateVersion: z.number().int().min(0).nullable().optional(),
});

Deno.serve(async (req: Request) => {
  const requestId = crypto.randomUUID();
  const startedAt = performance.now();
  const origin = req.headers.get('origin');
  const corsHeaders = getCorsHeaders(origin);

  try {
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (req.method !== 'POST') {
      return new Response(JSON.stringify({ code: 'METHOD_NOT_ALLOWED' }), {
        status: 405,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const contentLength = Number(req.headers.get('content-length') ?? '0');
    if (contentLength > MAX_BODY_BYTES) {
      return new Response(JSON.stringify({ code: 'PAYLOAD_TOO_LARGE' }), {
        status: 413,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const rawBody = await req.text();
    if (new TextEncoder().encode(rawBody).length > MAX_BODY_BYTES) {
      return new Response(JSON.stringify({ code: 'PAYLOAD_TOO_LARGE' }), {
        status: 413,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const userId = await verifyBearerJwt(req.headers.get('authorization'));
    if (!userId) {
      return jsonError(401, 'UNAUTHENTICATED', corsHeaders);
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawBody);
    } catch {
      return jsonError(400, 'INVALID_REQUEST', corsHeaders, {
        fieldErrors: { body: ['Invalid JSON payload'] },
      });
    }

    const parsed = SubmitReviewSchema.safeParse(parsedJson);
    if (!parsed.success) {
      return jsonError(400, 'INVALID_REQUEST', corsHeaders, {
        fieldErrors: parsed.error.flatten().fieldErrors,
      });
    }

    const input = parsed.data;
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    let secretKey: string;
    try {
      secretKey = getSecretKey();
    } catch {
      console.error(JSON.stringify({ requestId, userId, outcome: 'missing_secret_key' }));
      return jsonError(500, 'INTERNAL', corsHeaders, { requestId });
    }

    const admin = createClient(supabaseUrl, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // 6. Idempotency pre-check
    const { data: existingReview } = await admin
      .from('review_history')
      .select('id, progress_id, rating, due_at_after, scheduled_days')
      .eq('user_id', userId)
      .eq('idempotency_key', input.idempotencyKey)
      .maybeSingle();

    if (existingReview) {
      const { data: prog } = await admin
        .from('user_question_progress')
        .select('card_state, state_version')
        .eq('id', existingReview.progress_id)
        .maybeSingle();

      const durationMs = Math.round(performance.now() - startedAt);
      console.log(
        JSON.stringify({
          requestId,
          userId,
          eventType: input.eventType,
          outcome: 'replayed',
          durationMs,
        }),
      );

      return new Response(
        JSON.stringify({
          success: true,
          reviewId: existingReview.id,
          progressId: existingReview.progress_id,
          rating: fromDbRating(existingReview.rating),
          dueAt: existingReview.due_at_after,
          scheduledDays: Number(existingReview.scheduled_days ?? 0),
          cardState: prog?.card_state ?? 'Review',
          stateVersion: prog?.state_version ?? 1,
          replayed: true,
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Rate limit check: 120 reviews per user per hour
    const oneHourAgo = new Date(Date.now() - 3600_000).toISOString();
    const { count: recentCount } = await admin
      .from('review_history')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gte('created_at', oneHourAgo);

    if ((recentCount ?? 0) >= HOURLY_RATE_LIMIT) {
      return jsonError(429, 'RATE_LIMITED', corsHeaders, undefined, { 'Retry-After': '60' });
    }

    // 7. Load progress row
    const { data: progressRow } = await admin
      .from('user_question_progress')
      .select('id, user_id, question_id, fsrs_state, state_version')
      .eq('user_id', userId)
      .eq('question_id', input.questionId)
      .maybeSingle();

    if (input.progressId && (!progressRow || progressRow.id !== input.progressId)) {
      return jsonError(404, 'NOT_FOUND', corsHeaders);
    }

    if (!progressRow) {
      // Verify user has at least one roadmap membership for this question
      const { data: memberships } = await admin
        .from('roadmap_questions')
        .select('id, roadmaps!inner(user_id)')
        .eq('question_id', input.questionId)
        .eq('roadmaps.user_id', userId)
        .limit(1);

      if (!memberships || memberships.length === 0) {
        return jsonError(404, 'NOT_FOUND', corsHeaders);
      }
    }

    // Load user's desired_retention
    const { data: settings } = await admin
      .from('user_settings')
      .select('desired_retention')
      .eq('user_id', userId)
      .maybeSingle();

    const desiredRetention = Number(settings?.desired_retention ?? 0.9);
    const now = new Date(); // 8. Server clock only

    const existingCard =
      progressRow?.fsrs_state && Object.keys(progressRow.fsrs_state as object).length > 0
        ? (progressRow.fsrs_state as unknown as Card)
        : null;

    // 9. Compute FSRS schedule
    const result = await scheduleReview({
      desiredRetention,
      existingCard,
      rating: input.rating,
      now,
    });

    const nextCard = result.card as unknown as Record<string, unknown>;
    const rawDue = nextCard.dueAt ?? nextCard.due;
    const dueAtIso = rawDue instanceof Date ? rawDue.toISOString() : String(rawDue);
    const scheduledDays = Number(
      (nextCard.scheduledDays as number | undefined) ??
        (nextCard.scheduled_days as number | undefined) ??
        0,
    );
    const reps = Number((nextCard.reps as number | undefined) ?? 1);
    const lapses = Number((nextCard.lapses as number | undefined) ?? 0);
    const cardState = String(nextCard.scheduleStatus ?? nextCard.state ?? 'Review');

    // 10. Single atomic RPC call
    const { data: rpcResult, error: rpcError } = await admin.rpc('apply_review', {
      p_user_id: userId,
      p_question_id: input.questionId,
      p_progress_id: progressRow?.id ?? null,
      p_event_type: input.eventType,
      p_rating: toDbRating(input.rating),
      p_reviewed_at: now.toISOString(),
      p_due_at: dueAtIso,
      p_scheduled_days: scheduledDays,
      p_reps: reps,
      p_lapses: lapses,
      p_card_state: cardState,
      p_fsrs_state: nextCard,
      p_fsrs_lib_version: FSRS_LIB_VERSION,
      p_fsrs_model_version: FSRS_MODEL_VERSION,
      p_revlog: result.revlog as unknown as Record<string, unknown>,
      p_elapsed_seconds: input.elapsedSeconds ?? null,
      p_used_hint: input.usedHint,
      p_viewed_solution: input.viewedSolution,
      p_notes: input.notes ?? null,
      p_idempotency_key: input.idempotencyKey,
      p_expected_state_version: input.expectedStateVersion ?? progressRow?.state_version ?? null,
    });

    if (rpcError) {
      if (rpcError.code === '23505') {
        const { data: reRead } = await admin
          .from('review_history')
          .select('id, progress_id, rating, due_at_after, scheduled_days')
          .eq('user_id', userId)
          .eq('idempotency_key', input.idempotencyKey)
          .maybeSingle();

        if (reRead) {
          return new Response(
            JSON.stringify({
              success: true,
              reviewId: reRead.id,
              progressId: reRead.progress_id,
              rating: fromDbRating(reRead.rating),
              dueAt: reRead.due_at_after,
              scheduledDays: Number(reRead.scheduled_days ?? 0),
              cardState,
              stateVersion: (progressRow?.state_version ?? 0) + 1,
              replayed: true,
            }),
            { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
          );
        }
      }

      if (rpcError.message?.includes('CONCURRENT_UPDATE') || rpcError.code === '40001') {
        return jsonError(409, 'CONCURRENT_UPDATE', corsHeaders);
      }

      if (rpcError.message?.includes('NOT_FOUND') || rpcError.code === 'P0002') {
        return jsonError(404, 'NOT_FOUND', corsHeaders);
      }

      const durationMs = Math.round(performance.now() - startedAt);
      console.error(
        JSON.stringify({
          requestId,
          userId,
          eventType: input.eventType,
          outcome: 'rpc_error',
          durationMs,
        }),
      );
      return jsonError(500, 'INTERNAL', corsHeaders, { requestId });
    }

    const durationMs = Math.round(performance.now() - startedAt);
    console.log(
      JSON.stringify({
        requestId,
        userId,
        eventType: input.eventType,
        outcome: 'success',
        durationMs,
      }),
    );

    return new Response(
      JSON.stringify({
        success: true,
        reviewId: rpcResult.reviewId,
        progressId: rpcResult.progressId,
        rating: input.rating,
        dueAt: rpcResult.dueAt,
        scheduledDays: Number(rpcResult.scheduledDays ?? scheduledDays),
        cardState: rpcResult.cardState,
        stateVersion: rpcResult.stateVersion,
        replayed: false,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err) {
    const durationMs = Math.round(performance.now() - startedAt);
    console.error(
      JSON.stringify({
        requestId,
        outcome: 'unhandled_error',
        error: err instanceof Error ? err.message : String(err),
        durationMs,
      }),
    );
    return jsonError(500, 'INTERNAL', corsHeaders, { requestId });
  }
});
