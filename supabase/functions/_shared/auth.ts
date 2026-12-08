import { createRemoteJWKSet, jwtVerify } from 'npm:jose@5.9.6';

let cachedJwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getJwks() {
  if (cachedJwks) return cachedJwks;
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const jwksEnv = Deno.env.get('SUPABASE_JWKS');
  if (jwksEnv) {
    // Prefer injected JWKS URL or JSON if provided
    try {
      const parsed = JSON.parse(jwksEnv);
      if (parsed?.url) {
        cachedJwks = createRemoteJWKSet(new URL(parsed.url));
        return cachedJwks;
      }
    } catch {
      // ignore and fall back to standard endpoint
    }
  }
  if (!supabaseUrl) {
    throw new Error('SUPABASE_URL is not configured');
  }
  cachedJwks = createRemoteJWKSet(new URL(`${supabaseUrl}/auth/v1/.well-known/jwks.json`));
  return cachedJwks;
}

export async function verifyBearerJwt(authHeader: string | null): Promise<string | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;

  try {
    const jwks = getJwks();
    const { payload } = await jwtVerify(token, jwks);
    return typeof payload.sub === 'string' && payload.sub.length > 0 ? payload.sub : null;
  } catch {
    return null;
  }
}

export function getSecretKey(): string {
  const raw = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (raw) {
    try {
      const dict = JSON.parse(raw) as Record<string, string>;
      const firstKey = Object.values(dict).find((v) => typeof v === 'string' && v.length > 0);
      if (firstKey) return firstKey;
    } catch {
      // fall through
    }
  }
  throw new Error('SUPABASE_SECRET_KEYS is missing or invalid');
}
