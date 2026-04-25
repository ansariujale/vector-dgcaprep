import { useMemo, useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, UserPlus, Image, BadgeInfo, Upload, ChevronDown } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../supabaseClient';

const API = '/api';

function InlineSelectMenu({ value, onChange, placeholder, options }) {
  const wrapRef = useRef(null);
  const [open, setOpen] = useState(false);
  const selected = options.find(o => String(o.value) === String(value));

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      const el = wrapRef.current;
      if (!el) return;
      if (el.contains(e.target)) return;
      setOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [open]);

  return (
    <div ref={wrapRef} className="relative w-full min-w-0">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="w-full min-w-0 bg-transparent outline-none text-sm flex items-center justify-between gap-2"
      >
        <span className={`truncate ${selected && selected.value ? 'text-gray-200' : 'text-gray-600'}`}>
          {selected && selected.value ? selected.label : (placeholder || 'Select')}
        </span>
        <ChevronDown size={16} className={`text-gray-500 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      <div className={`absolute left-0 right-0 mt-2 rounded-2xl border border-white/10 bg-[#0B0B0C]/95 backdrop-blur-xl overflow-hidden ${open ? 'block' : 'hidden'}`}>
        <div className="max-h-56 overflow-y-auto py-1">
          {options.map((o, idx) => (
            <button
              key={`${o.value}-${idx}`}
              type="button"
              onClick={() => { onChange(o.value); setOpen(false); }}
              className={`w-full text-left px-3 py-2 text-xs font-semibold hover:bg-white/5 ${
                String(o.value) === String(value) ? 'bg-white/5 text-amber-200' : 'text-gray-200'
              }`}
              title={o.label}
            >
              <span className="block whitespace-normal break-words">{o.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Signup() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [college, setCollege] = useState('');
  const [collegeOther, setCollegeOther] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [collegeLoadError, setCollegeLoadError] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  const [avatarDataUrl, setAvatarDataUrl] = useState('');
  const [bio, setBio] = useState('');
  const [loading, setLoading] = useState(false);
  const avatarInputRef = useRef(null);

  const [colleges, setColleges] = useState([]);

  const collegeOptions = useMemo(() => {
    const cleaned = Array.isArray(colleges) ? colleges
      .map(s => String(s || '').trim())
      .filter(Boolean)
      .filter(s => s.toLowerCase() !== 'other')
      : [];
    return ['', ...cleaned, 'Other'];
  }, [colleges]);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setError('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      if (data?.session) navigate('/app', { replace: true });
    }).catch(() => {});
  }, [navigate]);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API}/user/colleges`)
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(String(data?.error || 'Failed to load colleges list.'));
        if (!data || !Array.isArray(data.colleges)) throw new Error('Invalid colleges response.');
        if (!cancelled) {
          setColleges(data.colleges);
          setCollegeLoadError('');
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setCollegeLoadError(String(e?.message || 'Could not load colleges list.'));
        }
      });
    return () => { cancelled = true; };
  }, []);

  const step1Ok = useMemo(() => {
    if (fullName.trim().length < 3) return false;
    const u = username.trim().toLowerCase();
    if (!/^[a-z0-9_.]{3,20}$/.test(u)) return false;
    const p = phone.replace(/\D/g, '');
    if (p.length < 8) return false;
    const e = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return false;
    const a = age.trim();
    if (a) {
      const n = Number(a);
      if (!Number.isFinite(n) || n < 10 || n > 100) return false;
    }
    if (!gender) return false;
    const resolvedCollege = college === 'Other' ? collegeOther.trim() : college;
    if (!resolvedCollege) return false;
    return true;
  }, [fullName, username, phone, email, age, gender, college, collegeOther]);

  const passwordIssues = useMemo(() => {
    const issues = [];
    if (password.length < 8) issues.push('At least 8 characters');
    if (!/[A-Z]/.test(password)) issues.push('One uppercase letter');
    if (!/[0-9]/.test(password)) issues.push('One number');
    if (!/[^A-Za-z0-9]/.test(password)) issues.push('One special character');
    return issues;
  }, [password]);

  const canSubmit = useMemo(() => {
    if (!step1Ok) return false;
    if (passwordIssues.length > 0) return false;
    if (password !== confirm) return false;
    return true;
  }, [step1Ok, passwordIssues.length, password, confirm]);

  const setAvatarFromFile = async (file) => {
    if (!file) return;
    if (!file.type || !file.type.startsWith('image/')) return setError('Please select an image file.');
    if (file.size > 2_000_000) return setError('Image is too large. Please choose a smaller file (max 2MB).');
    setError('');

    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read image.'));
      reader.readAsDataURL(file);
    });

    const compressed = await new Promise((resolve) => {
      const img = new window.Image();
      img.onload = () => {
        const max = 256;
        const scale = Math.min(1, max / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round((img.width || 1) * scale));
        const h = Math.max(1, Math.round((img.height || 1) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(dataUrl);
        ctx.drawImage(img, 0, 0, w, h);
        try {
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        } catch {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });

    setAvatarDataUrl(compressed);
  };

  const signUpGoogle = async () => {
    setError('');
    if (!isSupabaseConfigured()) return;
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + '/app?onboard=1' },
    });
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const name = fullName.trim();
    const usernameLower = username.trim().toLowerCase();
    const phoneDigits = phone.replace(/\D/g, '');
    const emailLower = email.trim().toLowerCase();
    const ageRaw = age.trim();
    const ageNum = ageRaw ? Number(ageRaw) : null;
    const resolvedCollege = college === 'Other' ? collegeOther.trim() : college;
    if (name.length < 3) return setError('Name must be at least 3 characters.');
    if (!/^[a-z0-9_.]{3,20}$/.test(usernameLower)) return setError('Username must be 3–20 characters (letters, numbers, _ or .).');
    if (phoneDigits.length < 8) return setError('Phone number looks too short.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLower)) return setError('Enter a valid email address.');
    if (ageRaw) {
      if (!Number.isFinite(ageNum) || ageNum < 10 || ageNum > 100) return setError('Enter a valid age (10–100) or leave it blank.');
    }
    if (!gender) return setError('Select your gender.');
    if (!resolvedCollege || resolvedCollege === 'Select college') return setError('Select your college.');
    if (passwordIssues.length > 0) return setError(`Password must include: ${passwordIssues.join(', ')}.`);
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    if (!isSupabaseConfigured()) return;

    try {
      localStorage.setItem('vector.pendingProfile', JSON.stringify({
        email: emailLower,
        username: usernameLower,
        name,
        phone: phoneDigits,
        gender,
        college: resolvedCollege,
        age: ageRaw ? ageNum : null,
        bio: bio.trim(),
        avatar_path: avatarDataUrl || null,
      }));
    } catch {}

    setLoading(true);
    const { data, error: err } = await supabase.auth.signUp({
      email: emailLower,
      password,
      options: {
        emailRedirectTo: window.location.origin + '/verified',
        data: {
          full_name: name,
          username: usernameLower,
          phone: phoneDigits,
          age: ageRaw ? ageNum : null,
          gender,
          college: resolvedCollege,
          bio: bio.trim(),
          avatar_path: avatarDataUrl || null,
        },
      },
    });
    if (err) {
      setLoading(false);
      setError(err.message || 'Failed to create account.');
      return;
    }

    const userId = data?.user?.id;
    const session = data?.session;
    if (userId && session) {
      const { error: profileErr } = await supabase
        .from('profiles')
        .upsert({
          user_id: userId,
          username: usernameLower,
          name,
          age: ageRaw ? ageNum : null,
          phone: phoneDigits,
          gender,
          college: resolvedCollege,
          bio: bio.trim(),
          avatar_path: avatarDataUrl || null,
        }, { onConflict: 'user_id' });

      if (profileErr) {
        window.vectorToast?.({ variant: 'error', title: 'Profile not saved', message: profileErr.message || 'Account created, but profile fields could not be saved.' });
      } else {
        try { localStorage.removeItem('vector.pendingProfile'); } catch {}
      }
      setLoading(false);
      navigate('/app', { replace: true });
      return;
    }

    setLoading(false);
    window.vectorToast?.({
      variant: 'info',
      title: 'Check your email',
      message: 'Your account was created. Please verify your email, then sign in.',
    });
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#0B0B0C] px-4 py-8 flex items-center justify-center relative overflow-hidden">
      <BubbleField />
      <div className="pointer-events-none absolute inset-0 dust-layer opacity-[0.45]" />
      <div className="pointer-events-none absolute -top-40 -left-32 w-[520px] h-[520px] bg-[radial-gradient(circle_at_center,_rgba(59,130,246,0.22),_transparent_65%)] opacity-40" />
      <div className="pointer-events-none absolute -bottom-48 right-[-120px] w-[560px] h-[560px] bg-[radial-gradient(circle_at_center,_rgba(14,165,233,0.16),_transparent_65%)] opacity-60" />
      <div className="w-full max-w-md">
        <div className="rounded-3xl bg-[#161618]/70 border border-white/10 p-5 shadow-[0_26px_80px_rgba(0,0,0,0.55)] backdrop-blur-2xl relative z-10">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-gray-500">Vector</p>
              <h1 className="mt-2 font-extrabold tracking-tight leading-[1.05]">Create account</h1>
              <p className="mt-3 text-base text-gray-400 leading-relaxed">
                Sign up to start building your study workspace.
              </p>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-[#0F0F10] flex items-center justify-center">
              <UserPlus size={22} className="text-white/85" />
            </div>
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-gray-500">Full name</p>
              <div className="border-b border-white/10 pb-2">
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your name"
                  className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full"
                  autoComplete="name"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-gray-500">Username</p>
              <div className="border-b border-white/10 pb-2">
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="username"
                  className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full"
                  autoComplete="username"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-gray-500">Phone</p>
              <div className="border-b border-white/10 pb-2">
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone number"
                  className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full"
                  autoComplete="tel"
                  inputMode="tel"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-gray-500">Email</p>
              <div className="border-b border-white/10 pb-2">
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full"
                  autoComplete="email"
                  inputMode="email"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-gray-500">Gender</p>
                <div className="border-b border-white/10 pb-2">
                  <InlineSelectMenu
                    value={gender}
                    onChange={setGender}
                    placeholder="Gender"
                    options={[
                      { value: '', label: 'Gender' },
                      { value: 'Male', label: 'Male' },
                      { value: 'Female', label: 'Female' },
                      { value: 'Other', label: 'Other' },
                    ]}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-gray-500">Age</p>
                <div className="border-b border-white/10 pb-2">
                  <input
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="Optional"
                    className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full"
                    inputMode="numeric"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-gray-500">College</p>
              <div className="border-b border-white/10 pb-2">
                <InlineSelectMenu
                  value={college}
                  onChange={setCollege}
                  placeholder="College"
                  options={collegeOptions.map(o => ({
                    value: o,
                    label: o ? o : 'College',
                  }))}
                />
              </div>
              {collegeLoadError && (
                <p className="text-[11px] text-amber-300/80">{collegeLoadError}</p>
              )}
            </div>

            {college === 'Other' && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-gray-500">College name</p>
                <div className="border-b border-white/10 pb-2">
                  <input
                    value={collegeOther}
                    onChange={(e) => setCollegeOther(e.target.value)}
                    placeholder="Your college"
                    className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-gray-500">Password</p>
              <div className="border-b border-white/10 pb-2 flex items-center gap-3">
                <input
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full"
                  type={show ? 'text' : 'password'}
                  autoComplete="new-password"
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

            {password && (
              <div className="rounded-2xl bg-white/5 border border-white/10 px-4 py-3 text-[11px] text-gray-300">
                <div className="flex items-center gap-2 text-gray-400">
                  <BadgeInfo size={14} className="text-gray-500" />
                  <span>Password requirements</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <span className={`px-2 py-1 rounded-full border ${password.length >= 8 ? 'border-emerald-500/30 text-emerald-300 bg-emerald-500/10' : 'border-white/10 text-gray-400 bg-white/5'}`}>8+ chars</span>
                  <span className={`px-2 py-1 rounded-full border ${/[A-Z]/.test(password) ? 'border-emerald-500/30 text-emerald-300 bg-emerald-500/10' : 'border-white/10 text-gray-400 bg-white/5'}`}>A-Z</span>
                  <span className={`px-2 py-1 rounded-full border ${/[0-9]/.test(password) ? 'border-emerald-500/30 text-emerald-300 bg-emerald-500/10' : 'border-white/10 text-gray-400 bg-white/5'}`}>0-9</span>
                  <span className={`px-2 py-1 rounded-full border ${/[^A-Za-z0-9]/.test(password) ? 'border-emerald-500/30 text-emerald-300 bg-emerald-500/10' : 'border-white/10 text-gray-400 bg-white/5'}`}>special</span>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-gray-500">Confirm password</p>
              <div className="border-b border-white/10 pb-2">
                <input
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Repeat password"
                  className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full"
                  type={show ? 'text' : 'password'}
                  autoComplete="new-password"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setProfileOpen(v => !v)}
              className="w-full rounded-2xl bg-white/5 border border-white/10 px-4 py-3 text-sm font-semibold text-gray-200 hover:bg-white/10 transition-all duration-200 inline-flex items-center justify-center gap-2"
            >
              <Image size={16} className="text-gray-400" />
              {profileOpen ? 'Hide profile (optional)' : 'Add profile (optional)'}
            </button>

            {profileOpen && (
              <div className="space-y-3 page-slide-in">
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    setAvatarFromFile(f).catch(() => setError('Could not process image.'));
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  className="w-full rounded-2xl bg-[#0F0F10]/40 border border-white/10 px-4 py-3 hover:bg-white/5 transition-all duration-200 flex items-center gap-3"
                >
                  <div className="h-10 w-10 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center overflow-hidden">
                    {avatarDataUrl ? (
                      <img src={avatarDataUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <Image size={18} className="text-gray-500" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0 text-left">
                    <p className="text-sm font-semibold text-gray-200">Upload profile photo</p>
                    <p className="text-[11px] text-gray-500 truncate">PNG/JPG · max 2MB</p>
                  </div>
                  <Upload size={16} className="text-gray-500" />
                </button>
                {avatarDataUrl && (
                  <button
                    type="button"
                    onClick={() => setAvatarDataUrl('')}
                    className="w-full rounded-2xl bg-white/5 border border-white/10 px-4 py-2 text-xs font-semibold text-gray-200 hover:bg-white/10 transition-all duration-200"
                  >
                    Remove photo
                  </button>
                )}
                <div className="rounded-2xl bg-[#0F0F10]/40 border border-white/10 px-4 py-3">
                  <textarea
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Short bio (optional)"
                    className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full resize-none"
                    rows={3}
                  />
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={!canSubmit || loading}
              className="w-full rounded-2xl bg-amber-500 text-black py-3 text-base font-semibold hover:bg-amber-400 transition-all duration-200 disabled:opacity-50 inline-flex items-center justify-center gap-2 hover:scale-[1.01]"
            >
              {loading ? 'Creating…' : 'Create account'}
              <ArrowRight size={18} />
            </button>
          </form>

          <div className="mt-6 flex flex-col items-center justify-center">
            <p className="text-xs text-gray-500 mb-3 font-medium">Or continue with</p>
            <button
              type="button"
              onClick={signUpGoogle}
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

          <div className="mt-5 flex items-center justify-between gap-3 text-sm">
            <Link to="/" className="text-gray-400 hover:text-gray-200 transition-colors">Back to home</Link>
            <Link to="/login" className="text-amber-300 hover:text-amber-200 transition-colors font-semibold">Sign in</Link>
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
