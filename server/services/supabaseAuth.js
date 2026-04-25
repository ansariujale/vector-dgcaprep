const { createClient } = require('@supabase/supabase-js');

function env(name) {
  const v = process.env[name];
  return v != null ? String(v).trim() : '';
}

function isSupabaseAuthConfigured() {
  return !!(env('SUPABASE_URL') && env('SUPABASE_ANON_KEY'));
}

function getSupabaseAuthClient() {
  const url = env('SUPABASE_URL');
  const anonKey = env('SUPABASE_ANON_KEY');
  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

async function getUserFromToken(token) {
  const t = token != null ? String(token).trim() : '';
  if (!t) return null;
  if (!isSupabaseAuthConfigured()) return null;
  const supabase = getSupabaseAuthClient();
  const { data, error } = await supabase.auth.getUser(t);
  if (error) return null;
  return data?.user || null;
}

async function getUserFromRequest(req) {
  const header = String(req.headers?.authorization || '');
  const match = header.match(/^Bearer\s+(.+)$/i);
  const bearer = match ? match[1] : '';
  if (bearer) return getUserFromToken(bearer);
  const q = req?.query?.token;
  if (q) return getUserFromToken(q);
  return null;
}

function requireSupabaseUser() {
  return async (req, res, next) => {
    try {
      const user = await getUserFromRequest(req);
      if (!user?.id) return res.status(401).json({ error: 'Unauthorized' });
      req.user = user;
      next();
    } catch {
      res.status(401).json({ error: 'Unauthorized' });
    }
  };
}

module.exports = {
  isSupabaseAuthConfigured,
  getUserFromToken,
  getUserFromRequest,
  requireSupabaseUser,
};
