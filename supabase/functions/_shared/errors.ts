export type ErrorCode =
  | 'UNAUTHENTICATED'
  | 'NOT_FOUND'
  | 'INVALID_REQUEST'
  | 'LIMIT_EXCEEDED'
  | 'CONCURRENT_UPDATE'
  | 'RATE_LIMITED'
  | 'UPSTREAM_UNAVAILABLE'
  | 'INTERNAL';

export function jsonError(
  status: number,
  code: ErrorCode,
  corsHeaders: Record<string, string>,
  extra?: Record<string, unknown>,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify({ code, ...extra }), {
    status,
    headers: {
      ...corsHeaders,
      ...extraHeaders,
      'Content-Type': 'application/json',
    },
  });
}
