import { useMemo, useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, User, BadgeInfo, KeyRound } from 'lucide-react';

function ensureDefaultUser() {
  try {
    const raw = localStorage.getItem('vector.users');
    if (raw) return;
    localStorage.setItem('vector.users', JSON.stringify([{
      username: 'admin',
      password: 'admin123',
      name: 'Admin',
      age: '',
      email: 'admin@vector.local',
      phone: '',
      gender: '',
      college: '',
      avatarDataUrl: '',
      bio: '',
      role: 'admin',
    }]));
  } catch {}
}

function getUsers() {
  try {
    const raw = localStorage.getItem('vector.users');
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function setUsers(users) {
  try {
    localStorage.setItem('vector.users', JSON.stringify(users));
  } catch {}
}

export default function Login() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetId, setResetId] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [resetConfirm, setResetConfirm] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');

  useEffect(() => {
    ensureDefaultUser();
    try {
      if (localStorage.getItem('vector.session')) navigate('/app', { replace: true });
    } catch {}
  }, [navigate]);

  const canSubmit = useMemo(() => username.trim().length > 0 && password.length > 0, [username, password]);
  const resetIssues = useMemo(() => {
    const issues = [];
    if (resetPassword.length < 8) issues.push('At least 8 characters');
    if (!/[A-Z]/.test(resetPassword)) issues.push('One uppercase letter');
    if (!/[0-9]/.test(resetPassword)) issues.push('One number');
    if (!/[^A-Za-z0-9]/.test(resetPassword)) issues.push('One special character');
    return issues;
  }, [resetPassword]);

  const submit = (e) => {
    e.preventDefault();
    setError('');
    const u = username.trim();
    const id = u.toLowerCase();
    const users = getUsers();
    const found = users.find(x => x && (String(x.username || '').toLowerCase() === id || String(x.email || '').toLowerCase() === id) && x.password === password);
    if (!found) {
      setError('Invalid username or password.');
      return;
    }
    try {
      localStorage.setItem('vector.session', String(found.username || id));
    } catch {}
    navigate('/app', { replace: true });
  };

  const doReset = (e) => {
    e.preventDefault();
    setResetError('');
    setResetSuccess('');

    const id = resetId.trim().toLowerCase();
    if (!id) return setResetError('Enter your username or email.');
    if (resetIssues.length > 0) return setResetError(`Password must include: ${resetIssues.join(', ')}.`);
    if (resetPassword !== resetConfirm) return setResetError('Passwords do not match.');

    const users = getUsers();
    const idx = users.findIndex(x => x && (String(x.username || '').toLowerCase() === id || String(x.email || '').toLowerCase() === id));
    if (idx < 0) return setResetError('No account found with that username/email.');

    const next = [...users];
    next[idx] = { ...next[idx], password: resetPassword };
    setUsers(next);
    setResetSuccess('Password updated. You can sign in now.');
    setUsername(String(next[idx]?.username || ''));
    setPassword(resetPassword);
    setForgotOpen(false);
    setResetId('');
    setResetPassword('');
    setResetConfirm('');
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

          <form onSubmit={submit} className="mt-6 space-y-3">
            <div className="rounded-2xl bg-[#0F0F10] border border-white/10 px-4 py-3 flex items-center gap-3">
              <User size={18} className="text-gray-500" />
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username or email"
                className="bg-transparent outline-none text-base text-gray-200 placeholder:text-gray-600 w-full"
                autoComplete="username"
              />
            </div>

            <div className="rounded-2xl bg-[#0F0F10] border border-white/10 px-4 py-3 flex items-center gap-3">
              <Lock size={18} className="text-gray-500" />
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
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

            {error && (
              <div className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={!canSubmit}
              className="w-full rounded-2xl bg-amber-500 text-black py-3 text-base font-semibold hover:bg-amber-400 transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              Continue
              <ArrowRight size={18} />
            </button>
          </form>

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

              <div className="mt-3 space-y-3">
                <div className="rounded-2xl bg-[#0F0F10]/70 border border-white/10 px-4 py-3 flex items-center gap-3">
                  <User size={18} className="text-gray-500" />
                  <input
                    value={resetId}
                    onChange={(e) => setResetId(e.target.value)}
                    placeholder="Username or email"
                    className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full"
                    autoComplete="username"
                  />
                </div>

                <div className="rounded-2xl bg-[#0F0F10]/70 border border-white/10 px-4 py-3 flex items-center gap-3">
                  <Lock size={18} className="text-gray-500" />
                  <input
                    value={resetPassword}
                    onChange={(e) => setResetPassword(e.target.value)}
                    placeholder="New password"
                    className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full"
                    type="password"
                    autoComplete="new-password"
                  />
                </div>

                <div className="rounded-2xl bg-[#0F0F10]/70 border border-white/10 px-4 py-3 flex items-center gap-3">
                  <Lock size={18} className="text-gray-500" />
                  <input
                    value={resetConfirm}
                    onChange={(e) => setResetConfirm(e.target.value)}
                    placeholder="Confirm new password"
                    className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full"
                    type="password"
                    autoComplete="new-password"
                  />
                </div>

                {resetPassword && (
                  <div className="rounded-2xl bg-[#0F0F10]/50 border border-white/10 px-4 py-3 text-[11px] text-gray-300">
                    <div className="flex items-center gap-2 text-gray-400">
                      <BadgeInfo size={14} className="text-gray-500" />
                      <span>Password requirements</span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <span className={`px-2 py-1 rounded-full border ${resetPassword.length >= 8 ? 'border-emerald-500/30 text-emerald-300 bg-emerald-500/10' : 'border-white/10 text-gray-400 bg-white/5'}`}>8+ chars</span>
                      <span className={`px-2 py-1 rounded-full border ${/[A-Z]/.test(resetPassword) ? 'border-emerald-500/30 text-emerald-300 bg-emerald-500/10' : 'border-white/10 text-gray-400 bg-white/5'}`}>A-Z</span>
                      <span className={`px-2 py-1 rounded-full border ${/[0-9]/.test(resetPassword) ? 'border-emerald-500/30 text-emerald-300 bg-emerald-500/10' : 'border-white/10 text-gray-400 bg-white/5'}`}>0-9</span>
                      <span className={`px-2 py-1 rounded-full border ${/[^A-Za-z0-9]/.test(resetPassword) ? 'border-emerald-500/30 text-emerald-300 bg-emerald-500/10' : 'border-white/10 text-gray-400 bg-white/5'}`}>special</span>
                    </div>
                  </div>
                )}

                {resetError && (
                  <div className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
                    {resetError}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full rounded-2xl bg-amber-500 text-black py-3 text-sm font-semibold hover:bg-amber-400 transition-all duration-200 inline-flex items-center justify-center gap-2 hover:scale-[1.01]"
                >
                  Update password
                  <ArrowRight size={16} />
                </button>
              </div>
            </form>
          )}

          <div className="mt-5 flex items-center justify-between gap-3 text-sm">
            <Link to="/" className="text-gray-400 hover:text-gray-200 transition-colors">Back to home</Link>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => { setForgotOpen(v => !v); setResetError(''); setResetSuccess(''); }}
                className="text-gray-400 hover:text-gray-200 transition-colors"
              >
                Forgot password?
              </button>
              <Link to="/signup" className="text-amber-300 hover:text-amber-200 transition-colors font-semibold">Create account</Link>
            </div>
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
