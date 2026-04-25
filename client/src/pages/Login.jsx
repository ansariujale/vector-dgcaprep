import { useMemo, useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, BadgeInfo, KeyRound } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../supabaseClient';

export default function Login() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetId, setResetId] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setError('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      if (data?.session) navigate('/app', { replace: true });
    }).catch(() => {});
  }, [navigate]);

  const canSubmit = useMemo(() => username.trim().length > 0 && password.length > 0, [username, password]);
  const canSendReset = useMemo(() => resetId.trim().includes('@'), [resetId]);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!isSupabaseConfigured()) return;
    const email = username.trim().toLowerCase();
    if (!email.includes('@')) {
      setError('Use your email address or sign in with Google.');
      return;
    }
    setLoading(true);
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (err) {
      setError(err.message || 'Failed to sign in.');
      return;
    }
    navigate('/app', { replace: true });
  };

  const doReset = async (e) => {
    e.preventDefault();
    setResetError('');
    setResetSuccess('');

    if (!isSupabaseConfigured()) return;
    const email = resetId.trim().toLowerCase();
    if (!email.includes('@')) return setResetError('Enter your email address.');
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + '/login' });
    if (err) return setResetError(err.message || 'Failed to send reset email.');
    setResetSuccess('Password reset link sent. Check your email.');
    setForgotOpen(false);
    setResetId('');
  };

  const signInGoogle = async () => {
    setError('');
    if (!isSupabaseConfigured()) return;
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + '/app?onboard=1' },
    });
  };

  return (
    <div className="min-h-screen bg-[#0B0B0C] px-4 py-10 flex items-center justify-center relative overflow-hidden">
      <BubbleField />
      <div className="pointer-events-none absolute inset-0 dust-layer opacity-[0.45]" />
      <div className="pointer-events-none absolute -top-40 -left-32 w-[520px] h-[520px] bg-[radial-gradient(circle_at_center,_rgba(59,130,246,0.22),_transparent_65%)] opacity-40" />
      <div className="pointer-events-none absolute -bottom-48 right-[-120px] w-[560px] h-[560px] bg-[radial-gradient(circle_at_center,_rgba(14,165,233,0.16),_transparent_65%)] opacity-60" />
      <div className="w-full max-w-md">
        <div className="rounded-3xl bg-[#161618]/75 border border-white/10 p-6 shadow-[0_26px_80px_rgba(0,0,0,0.55)] backdrop-blur-2xl relative z-10">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-gray-500">Vector</p>
              <h1 className="mt-2 font-extrabold tracking-tight leading-[1.05]">Sign in</h1>
              <p className="mt-3 text-base text-gray-400 leading-relaxed">
                Use your workspace credentials to continue.
              </p>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-[#0F0F10] flex items-center justify-center">
              <Lock size={22} className="text-white/85" />
            </div>
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-gray-500">Email</p>
              <div className="border-b border-white/10 pb-2">
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="you@example.com"
                  className="bg-transparent outline-none text-base text-gray-200 placeholder:text-gray-600 w-full"
                  autoComplete="email"
                  inputMode="email"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-gray-500">Password</p>
              <div className="border-b border-white/10 pb-2 flex items-center gap-3">
                <input
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="bg-transparent outline-none text-base text-gray-200 placeholder:text-gray-600 w-full"
                  type={show ? 'text' : 'password'}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShow(v => !v)}
                  className="text-gray-500 hover:text-gray-200 transition-colors"
                  aria-label={show ? 'Hide password' : 'Show password'}
                >
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={!canSubmit || loading}
              className="w-full rounded-2xl bg-amber-500 text-black py-3 text-base font-semibold hover:bg-amber-400 transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              {loading ? 'Signing in…' : 'Continue'}
              <ArrowRight size={18} />
            </button>
          </form>

          <div className="mt-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => { setForgotOpen(v => !v); setResetError(''); setResetSuccess(''); }}
              className="text-sm text-gray-400 hover:text-gray-200 transition-colors"
            >
              Forgot password?
            </button>
            <Link to="/signup" className="text-sm text-amber-300 hover:text-amber-200 transition-colors font-semibold">
              Create account
            </Link>
          </div>

          <div className="mt-6 flex flex-col items-center justify-center">
            <p className="text-xs text-gray-500 mb-3 font-medium">Or continue with</p>
            <button
              type="button"
              onClick={signInGoogle}
              className="h-11 w-11 rounded-full bg-white flex items-center justify-center hover:scale-105 transition-transform shadow-lg"
              aria-label="Continue with Google"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
            </button>
          </div>

          {resetSuccess && (
            <div className="mt-3 rounded-2xl bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300 flex items-start gap-2">
              <BadgeInfo size={16} className="shrink-0 mt-0.5 text-emerald-400" />
              <span>{resetSuccess}</span>
            </div>
          )}

          {forgotOpen && (
            <form onSubmit={doReset} className="mt-4 rounded-3xl bg-white/5 border border-white/10 p-4 page-slide-in">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <KeyRound size={16} className="text-gray-400" />
                  <p className="text-sm font-semibold text-gray-200">Reset password</p>
                </div>
                <button
                  type="button"
                  onClick={() => { setForgotOpen(false); setResetError(''); }}
                  className="text-xs font-semibold text-gray-400 hover:text-gray-200 transition-colors"
                >
                  Close
                </button>
              </div>

              <div className="mt-4 space-y-3">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-gray-500">Email</p>
                  <div className="border-b border-white/10 pb-2">
                    <input
                      value={resetId}
                      onChange={(e) => setResetId(e.target.value)}
                      placeholder="you@example.com"
                      className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full"
                      autoComplete="email"
                      inputMode="email"
                    />
                  </div>
                </div>

                {resetError && (
                  <div className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
                    {resetError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!canSendReset}
                  className="w-full rounded-2xl bg-amber-500 text-black py-3 text-sm font-semibold hover:bg-amber-400 transition-all duration-200 inline-flex items-center justify-center gap-2 hover:scale-[1.01] disabled:opacity-50"
                >
                  Send reset link
                  <ArrowRight size={16} />
                </button>
              </div>
            </form>
          )}

          <div className="mt-5 flex items-center justify-between gap-3 text-sm">
            <Link to="/" className="text-gray-400 hover:text-gray-200 transition-colors">Back to home</Link>
            <span className="text-gray-500">Vector</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function BubbleField() {
  const containerRef = useRef(null);
  const bubbleRefs = useRef([]);

  const bubbles = useMemo(() => {
    let s = 1337;
    const rand = () => {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      return ((s >>> 0) % 10000) / 10000;
    };
    const palette = [
      ['rgba(59,130,246,0.40)', 'rgba(59,130,246,0)'],
      ['rgba(14,165,233,0.40)', 'rgba(14,165,233,0)'],
      ['rgba(168,85,247,0.34)', 'rgba(168,85,247,0)'],
      ['rgba(34,211,238,0.34)', 'rgba(34,211,238,0)'],
    ];
    const out = [];
    for (let i = 0; i < 22; i++) {
      const x = Math.round((8 + rand() * 84) * 10) / 10;
      const y = Math.round((8 + rand() * 84) * 10) / 10;
      const size = Math.round(34 + rand() * 110);
      const radius = Math.round(120 + rand() * 150);
      const push = Math.round(18 + rand() * 42);
      const dur = 7.5 + rand() * 10.5;
      const delay = -1 * (rand() * 6);
      const op = 0.06 + rand() * 0.12;
      const [c1, c2] = palette[Math.floor(rand() * palette.length)];
      out.push({ x, y, size, radius, push, dur, delay, op, c1, c2 });
    }
    return out;
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let rect = null;
    let raf = 0;

    const reset = () => {
      for (const node of bubbleRefs.current) {
        if (node) node.style.transform = 'translate3d(0px, 0px, 0)';
      }
    };

    const onMove = (e) => {
      if (!rect) rect = el.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;

      if (cx < 0 || cy < 0 || cx > rect.width || cy > rect.height) {
        reset();
        return;
      }

      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        for (let i = 0; i < bubbles.length; i++) {
          const node = bubbleRefs.current[i];
          if (!node) continue;
          const b = bubbles[i];
          const bx = (b.x / 100) * rect.width;
          const by = (b.y / 100) * rect.height;
          const dx = bx - cx;
          const dy = by - cy;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const r = b.radius;
          if (dist >= r) {
            node.style.transform = 'translate3d(0px, 0px, 0)';
            continue;
          }
          const strength = (r - dist) / r;
          const nx = dist > 0.001 ? dx / dist : 0;
          const ny = dist > 0.001 ? dy / dist : -1;
          const push = strength * b.push;
          node.style.transform = `translate3d(${(nx * push).toFixed(2)}px, ${(ny * push).toFixed(2)}px, 0)`;
        }
      });
    };

    const onResize = () => { rect = null; };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('resize', onResize);
    window.addEventListener('blur', reset);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('blur', reset);
    };
  }, [bubbles]);

  return (
    <div ref={containerRef} className="pointer-events-none absolute inset-0">
      {bubbles.map((b, idx) => (
        <div key={`${b.x}-${b.y}-${b.size}`} className="absolute" style={{ left: `${b.x}%`, top: `${b.y}%` }}>
          <div style={{ transform: 'translate(-50%, -50%)' }}>
            <div ref={(node) => { bubbleRefs.current[idx] = node; }} style={{ transition: 'transform 160ms ease-out', willChange: 'transform' }}>
              <div
                className="bubble-float rounded-full blur-xl"
                style={{
                  width: b.size,
                  height: b.size,
                  opacity: b.op,
                  background: `radial-gradient(circle at 30% 30%, ${b.c1}, ${b.c2} 70%)`,
                  animationDuration: `${b.dur}s`,
                  animationDelay: `${b.delay}s`,
                }}
              />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
