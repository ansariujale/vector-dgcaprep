import { useMemo, useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, UserPlus, User, Phone, Mail, GraduationCap, Users, Image, BadgeInfo, Upload, ChevronDown } from 'lucide-react';

function ensureDefaultUser() {
  try {
    const raw = localStorage.getItem('vector.users');
    if (raw) return;
    localStorage.setItem('vector.users', JSON.stringify([{
      username: 'admin',
      password: 'admin123',
      name: 'Admin',
      age: '26',
      email: 'admin@vector.local',
      phone: '+91 7977271728',
      gender: 'Male',
      college: 'Thakur Institute of Aviation Technology',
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

function setUsers(users) {
  try {
    localStorage.setItem('vector.users', JSON.stringify(users));
  } catch {}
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
  const [step, setStep] = useState(1);
  const [profileOpen, setProfileOpen] = useState(false);
  const [avatarDataUrl, setAvatarDataUrl] = useState('');
  const [bio, setBio] = useState('');
  const avatarInputRef = useRef(null);

  const collegeOptions = useMemo(() => ([
    '',
    'IIT Bombay',
    'IIT Delhi',
    'NIT Trichy',
    'BITS Pilani',
    'Other',
  ]), []);

  useEffect(() => {
    ensureDefaultUser();
    try {
      if (localStorage.getItem('vector.session')) navigate('/app', { replace: true });
    } catch {}
  }, [navigate]);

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

  const goNext = () => {
    setError('');
    const name = fullName.trim();
    const usernameLower = username.trim().toLowerCase();
    const phoneDigits = phone.replace(/\D/g, '');
    const emailLower = email.trim().toLowerCase();
    const resolvedCollege = college === 'Other' ? collegeOther.trim() : college;

    if (name.length < 3) return setError('Name must be at least 3 characters.');
    if (!/^[a-z0-9_.]{3,20}$/.test(usernameLower)) return setError('Username must be 3–20 characters (letters, numbers, _ or .).');
    if (phoneDigits.length < 8) return setError('Phone number looks too short.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLower)) return setError('Enter a valid email address.');
    if (!gender) return setError('Select your gender.');
    if (!resolvedCollege) return setError('Select your college.');
    setStep(2);
  };

  const goBack = () => {
    setError('');
    setStep(1);
  };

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

  const submit = (e) => {
    e.preventDefault();
    setError('');
    if (step === 1) return goNext();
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
    const users = getUsers();
    if (users.some(x => x && String(x.username || '').toLowerCase() === usernameLower)) {
      setError('Username already exists.');
      return;
    }
    if (users.some(x => x && String(x.email || '').toLowerCase() === emailLower)) {
      setError('An account with this email already exists.');
      return;
    }
    const next = [...users, {
      username: usernameLower,
      password,
      name,
      age: ageRaw ? ageNum : '',
      phone: phoneDigits,
      email: emailLower,
      gender,
      college: resolvedCollege,
      avatarDataUrl,
      bio: bio.trim(),
      role: 'student',
    }];
    setUsers(next);
    try {
      localStorage.setItem('vector.session', usernameLower);
    } catch {}
    navigate('/app', { replace: true });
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

          <div className="mt-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className={`h-1.5 w-10 rounded-full ${step === 1 ? 'bg-amber-400' : 'bg-white/10'}`} />
              <div className={`h-1.5 w-10 rounded-full ${step === 2 ? 'bg-amber-400' : 'bg-white/10'}`} />
            </div>
            <p className="text-[11px] text-gray-500 font-semibold">Step {step} / 2</p>
          </div>

          <form onSubmit={submit} className="mt-5 space-y-3">
            <div key={step} className="page-slide-in">
              {step === 1 && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-[#0F0F10]/70 border border-white/10 px-4 py-3 flex items-center gap-3">
                      <User size={18} className="text-gray-500" />
                      <input
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Full name"
                        className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full"
                        autoComplete="name"
                      />
                    </div>
                    <div className="rounded-2xl bg-[#0F0F10]/70 border border-white/10 px-4 py-3 flex items-center gap-3">
                      <UserPlus size={18} className="text-gray-500" />
                      <input
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Username"
                        className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full"
                        autoComplete="username"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-[#0F0F10]/70 border border-white/10 px-4 py-3 flex items-center gap-3">
                      <Phone size={18} className="text-gray-500" />
                      <input
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="Phone"
                        className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full"
                        autoComplete="tel"
                        inputMode="tel"
                      />
                    </div>
                    <div className="rounded-2xl bg-[#0F0F10]/70 border border-white/10 px-4 py-3 flex items-center gap-3">
                      <Mail size={18} className="text-gray-500" />
                      <input
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Email"
                        className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full"
                        autoComplete="email"
                        inputMode="email"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-2xl bg-[#0F0F10]/70 border border-white/10 px-4 py-3 flex items-center gap-3">
                      <Users size={18} className="text-gray-500" />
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

                    <div className="rounded-2xl bg-[#0F0F10]/70 border border-white/10 px-4 py-3 flex items-center gap-3">
                      <BadgeInfo size={18} className="text-gray-500" />
                      <input
                        value={age}
                        onChange={(e) => setAge(e.target.value)}
                        placeholder="Age (optional)"
                        className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full"
                        inputMode="numeric"
                      />
                    </div>

                    <div className="rounded-2xl bg-[#0F0F10]/70 border border-white/10 px-4 py-3 flex items-center gap-3">
                      <GraduationCap size={18} className="text-gray-500" />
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
                  </div>

                  {college === 'Other' && (
                    <div className="rounded-2xl bg-[#0F0F10]/70 border border-white/10 px-4 py-3 flex items-center gap-3">
                      <GraduationCap size={18} className="text-gray-500" />
                      <input
                        value={collegeOther}
                        onChange={(e) => setCollegeOther(e.target.value)}
                        placeholder="College name"
                        className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full"
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={goNext}
                    className="w-full rounded-2xl bg-amber-500 text-black py-3 text-base font-semibold hover:bg-amber-400 transition-all duration-200 inline-flex items-center justify-center gap-2 hover:scale-[1.01]"
                  >
                    Continue
                    <ArrowRight size={18} />
                  </button>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-3">
                  <div className="rounded-2xl bg-[#0F0F10]/70 border border-white/10 px-4 py-3 flex items-center gap-3">
                    <Lock size={18} className="text-gray-500" />
                    <input
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password"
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

                  <div className="rounded-2xl bg-[#0F0F10]/70 border border-white/10 px-4 py-3 flex items-center gap-3">
                    <Lock size={18} className="text-gray-500" />
                    <input
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                      placeholder="Confirm password"
                      className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full"
                      type={show ? 'text' : 'password'}
                      autoComplete="new-password"
                    />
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
                        className="w-full rounded-2xl bg-[#0F0F10]/70 border border-white/10 px-4 py-3 hover:bg-white/5 transition-all duration-200 flex items-center gap-3"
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
                      <div className="rounded-2xl bg-[#0F0F10]/70 border border-white/10 px-4 py-3">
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

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={goBack}
                      className="rounded-2xl bg-white/5 border border-white/10 py-3 text-sm font-semibold text-gray-200 hover:bg-white/10 transition-all duration-200"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={!canSubmit}
                      className="rounded-2xl bg-amber-500 text-black py-3 text-sm font-semibold hover:bg-amber-400 transition-all duration-200 disabled:opacity-50 inline-flex items-center justify-center gap-2 hover:scale-[1.01]"
                    >
                      Create
                      <ArrowRight size={16} />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {error && (
              <div className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
                {error}
              </div>
            )}
          </form>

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
