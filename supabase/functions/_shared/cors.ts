const ALLOWED_ORIGINS = new Set<string>(['http://localhost:5173', 'http://localhost:4173']);

const extraOrigin = Deno.env.get('APP_ORIGIN');
if (extraOrigin) {
  ALLOWED_ORIGINS.add(extraOrigin);
}

export function getCorsHeaders(origin: string | null): Record<string, string> {
  const allowed = origin && ALLOWED_ORIGINS.has(origin) ? origin : 'http://localhost:5173';
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}
