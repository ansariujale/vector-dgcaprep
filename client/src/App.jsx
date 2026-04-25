import { Component, useEffect, useMemo, useRef, useState } from 'react';
import { Routes, Route, useLocation, Link, Navigate, useNavigate } from 'react-router-dom';
import { Home, Compass, FileText, Library as LibraryIcon, Upload, MessageCircle, Layers, Target, Sparkles, ChevronLeft, ChevronRight, PanelRight, Search, Sun, Moon, Settings, LogOut, BarChart3, PenLine, X } from 'lucide-react';
import BottomNav from './components/BottomNav';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import Feed from './pages/Feed';
import Explore from './pages/Explore';
import Quiz from './pages/Quiz';
import Library from './pages/Library';
import Profile from './pages/Profile';
import Landing from './pages/Home';
import Login from './pages/Login';
import Signup from './pages/Signup';
import StudyCard from './pages/StudyCard';
import Revision from './pages/Revision';
import AddContent from './pages/AddContent';
import ExamTracker from './pages/ExamTracker';
import TopicStudy from './pages/TopicStudy';
import Flashcards from './pages/Flashcards';
import Chat from './pages/Chat';
import Import from './pages/Import';
import StudyPlan from './pages/StudyPlan';
import AnswerPractice from './pages/AnswerPractice';
import RagSetup from './pages/RagSetup';
import CreateCard from './pages/CreateCard';
import StudyMaterials from './pages/StudyMaterials';
import ImportPdfs from './pages/ImportPdfs';
import MyPdfs from './pages/MyPdfs';

const SIDEBAR_MIN_WIDTH = 88;
const SIDEBAR_MAX_WIDTH = 280;
const SIDEBAR_EXPANDED_THRESHOLD = 186;

const TOP_NAV_ITEMS = [
  { to: '/app', label: 'Home' },
  { to: '/library', label: 'Library' },
  { to: '/exam', label: 'Exam' },
  { to: '/flashcards', label: 'Flashcards' },
  { to: '/chat', label: 'Chat' },
];

const AVATAR_BUCKET_CANDIDATES = Array.from(new Set([
  (import.meta.env.VITE_SUPABASE_AVATAR_BUCKET ? String(import.meta.env.VITE_SUPABASE_AVATAR_BUCKET).trim() : ''),
  'avatar',
].filter(Boolean)));

function isDataUrl(value) {
  return typeof value === 'string' && value.startsWith('data:');
}

function isHttpUrl(value) {
  return typeof value === 'string' && /^https?:\/\//i.test(value);
}

function isGoogleUser(user) {
  const provider = String(user?.app_metadata?.provider || '').toLowerCase();
  const providers = Array.isArray(user?.app_metadata?.providers) ? user.app_metadata.providers.map(p => String(p || '').toLowerCase()) : [];
  if (provider === 'google') return true;
  if (providers.includes('google')) return true;
  const identities = Array.isArray(user?.identities) ? user.identities : [];
  if (identities.some(i => String(i?.provider || '').toLowerCase() === 'google')) return true;
  return false;
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

function dataUrlToBlob(dataUrl) {
  const [head, body] = String(dataUrl || '').split(',');
  const mime = (head.match(/data:([^;]+);base64/i) || [])[1] || 'application/octet-stream';
  const bin = atob(body || '');
  const len = bin.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

async function compressImageToJpegBlob(file, maxSide = 512, quality = 0.86) {
  const srcDataUrl = await fileToDataUrl(file);
  const img = await new Promise((resolve, reject) => {
    const el = new window.Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to load image.'));
    el.src = srcDataUrl;
  });

  const w0 = Number(img.width || 1);
  const h0 = Number(img.height || 1);
  const scale = Math.min(1, maxSide / Math.max(w0, h0));
  const w = Math.max(1, Math.round(w0 * scale));
  const h = Math.max(1, Math.round(h0 * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { blob: file, contentType: String(file.type || 'application/octet-stream') };
  ctx.drawImage(img, 0, 0, w, h);

  const blob = await new Promise((resolve) => {
    canvas.toBlob((b) => resolve(b || file), 'image/jpeg', quality);
  });
  return { blob, contentType: 'image/jpeg' };
}

async function getAvatarUrlFromStorage(bucket, objectPath) {
  if (!supabase || !bucket || !objectPath) return '';
  try {
    const signed = await supabase.storage.from(bucket).createSignedUrl(objectPath, 60 * 60 * 24 * 7);
    if (!signed.error && signed.data?.signedUrl) return signed.data.signedUrl;
  } catch {}
  try {
    const pub = supabase.storage.from(bucket).getPublicUrl(objectPath);
    return String(pub?.data?.publicUrl || '');
  } catch {
    return '';
  }
}

async function uploadAvatarToBucket({ userId, blob, contentType }) {
  if (!supabase || !userId || !blob) throw new Error('Missing upload inputs.');
  const objectPath = `${userId}/avatar.jpg`;
  let lastErr = null;

  for (const bucket of AVATAR_BUCKET_CANDIDATES) {
    try {
      const { error } = await supabase.storage
        .from(bucket)
        .upload(objectPath, blob, { upsert: true, contentType, cacheControl: '3600' });
      if (!error) {
        const url = await getAvatarUrlFromStorage(bucket, objectPath);
        return { bucket, objectPath, url };
      }
      lastErr = error;
    } catch (e) {
      lastErr = e;
    }
  }

  const buckets = AVATAR_BUCKET_CANDIDATES.join(', ') || '(none)';
  let available = '';
  try {
    const { data } = await supabase.storage.listBuckets();
    const names = Array.isArray(data) ? data.map(b => b?.name).filter(Boolean) : [];
    if (names.length) available = ` Available buckets: ${names.join(', ')}.`;
  } catch {}
  let msg = '';
  if (lastErr && typeof lastErr === 'object') {
    msg = String(lastErr.message || lastErr.error_description || lastErr.error || lastErr.details || lastErr.hint || '');
    if (!msg) {
      try { msg = JSON.stringify(lastErr); } catch { msg = String(lastErr); }
    }
  } else {
    msg = String(lastErr || '');
  }
  const fallback = ' Check bucket name and Storage policies (INSERT/UPDATE for authenticated users).';
  throw new Error(`Avatar upload failed. Buckets tried: ${buckets}.${available}${msg ? ` ${msg}` : fallback}`);
}

function VectorMark({ className = '' }) {
  return (
    <svg width="28" height="25" viewBox="0 0 28 25" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <path
        d="M2.74273 10.4703H0.746094L6.50912 24.4928H8.27887C8.27887 24.4928 9.01775 17.104 14.2688 10.4703C20.7579 2.27257 27.7461 0.492798 27.7461 0.492798C27.7461 0.492798 19.578 1.89505 13.3612 8.31302C9.21444 12.0094 6.50912 19.4231 6.50912 19.4231L2.74273 10.4703Z"
        stroke="currentColor"
      />
    </svg>
  );
}

function VectorFullLogo({ className = '' }) {
  return (
    <div className={`inline-flex items-center gap-2 ${className}`}>
      <span className="h-10 w-10 rounded-xl bg-[rgb(var(--overlay)/0.06)] border border-cockpit-border flex items-center justify-center">
        <VectorMark className="h-6 w-6 text-white" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-extrabold tracking-tight text-white">Vector</span>
        <span className="block text-[11px] leading-tight text-gray-500">Workspace</span>
      </span>
    </div>
  );
}

function ToastViewport({ toasts, onDismiss }) {
  if (!toasts.length) return null;
  return (
    <div className="fixed z-[99999] top-3 right-3 left-3 sm:left-auto sm:w-[380px] space-y-2 pointer-events-none">
      {toasts.map((t) => {
        const tone = t.variant === 'error'
          ? 'border-red-500/25'
          : t.variant === 'success'
            ? 'border-emerald-500/25'
            : 'border-cockpit-border';

        const dot = t.variant === 'error'
          ? 'bg-red-400'
          : t.variant === 'success'
            ? 'bg-emerald-400'
            : 'bg-cockpit-glow';

        return (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto rounded-2xl border ${tone} bg-cockpit-card/95 backdrop-blur-xl px-3.5 py-3 shadow-none`}
          >
            <div className="flex items-start gap-3">
              <div className={`mt-1.5 h-2 w-2 rounded-full ${dot}`} />
              <div className="flex-1 min-w-0">
                {t.title && <p className="text-xs font-bold text-[rgb(var(--text-primary))]">{t.title}</p>}
                <p className={`text-xs text-[rgb(var(--text-muted))] whitespace-pre-line ${t.title ? 'mt-0.5' : ''}`}>{t.message}</p>
              </div>
              <button
                type="button"
                onClick={() => onDismiss(t.id)}
                className="h-8 w-8 rounded-xl border border-cockpit-border bg-[rgb(var(--overlay)/0.04)] hover:bg-[rgb(var(--overlay)/0.08)] flex items-center justify-center text-gray-300"
                aria-label="Dismiss"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ConfirmDialog({ open, title, message, confirmText, cancelText, variant, onConfirm, onCancel }) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onCancel?.();
      if (e.key === 'Enter') onConfirm?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel, onConfirm]);

  if (!open) return null;

  const confirmTone = variant === 'danger'
    ? 'bg-red-500/15 text-red-200 hover:bg-red-500/22 border-red-500/25'
    : 'bg-aviation-600/25 text-aviation-100 hover:bg-aviation-600/35 border-aviation-500/25';

  return (
    <div className="fixed inset-0 z-[99998]">
      <div className="absolute inset-0 bg-black/65" onMouseDown={onCancel} />
      <div className="absolute inset-0 flex items-center justify-center p-4">
        <div
          className="w-full max-w-md rounded-2xl border border-cockpit-border bg-cockpit-card/95 backdrop-blur-xl shadow-none overflow-hidden"
          onMouseDown={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
        >
          <div className="px-4 py-3 border-b border-cockpit-border flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-[rgb(var(--text-primary))] truncate">{title || 'Confirm'}</p>
              {message && <p className="text-xs text-[rgb(var(--text-muted))] mt-0.5 whitespace-pre-line">{message}</p>}
            </div>
            <button
              type="button"
              onClick={onCancel}
              className="h-9 w-9 rounded-xl border border-cockpit-border bg-[rgb(var(--overlay)/0.04)] hover:bg-[rgb(var(--overlay)/0.08)] flex items-center justify-center text-gray-300"
              aria-label="Close"
            >
              <X size={16} />
            </button>
          </div>
          <div className="px-4 py-3 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-3.5 py-2 rounded-xl border border-cockpit-border bg-[rgb(var(--overlay)/0.05)] hover:bg-[rgb(var(--overlay)/0.08)] text-xs font-semibold text-gray-200"
            >
              {cancelText || 'Cancel'}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className={`px-3.5 py-2 rounded-xl border text-xs font-semibold ${confirmTone}`}
            >
              {confirmText || 'Confirm'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function useTimeTracker(enabled = true) {
  const location = useLocation();
  const lastLog = useRef(Date.now());

  useEffect(() => {
    if (!enabled) return;
    const interval = setInterval(() => {
      const now = Date.now();
      const elapsed = Math.round((now - lastLog.current) / 1000);
      if (elapsed >= 25 && elapsed <= 60) {
        fetch('/api/analytics/log-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ duration: elapsed, page: location.pathname }),
        }).catch(() => {});
        lastLog.current = now;
      }
    }, 30000);

    return () => clearInterval(interval);
  }, [enabled, location.pathname]);

  // Also log on page change
  useEffect(() => {
    if (!enabled) return;
    const now = Date.now();
    const elapsed = Math.round((now - lastLog.current) / 1000);
    if (elapsed >= 5) {
      fetch('/api/analytics/log-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ duration: elapsed, page: location.pathname }),
      }).catch(() => {});
      lastLog.current = now;
    }
  }, [enabled, location.pathname]);
}

const NAV_ITEMS = [
  { to: '/app', label: 'Feed', icon: Home },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/quiz', label: 'Quiz', icon: FileText },
  { to: '/library', label: 'Library', icon: LibraryIcon },
  { to: '/my-pdfs', label: 'PDFs', icon: Upload },
  { to: '/chat', label: 'Ask', icon: MessageCircle },
  { to: '/flashcards', label: 'Cards', icon: Layers },
  { to: '/exam', label: 'Exam', icon: Target },
  { to: '/profile', label: 'Progress', icon: BarChart3 },
];

function DesktopSidebar({ width, setWidth, theme, setTheme }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const expanded = width >= SIDEBAR_EXPANDED_THRESHOLD;
  const [resizing, setResizing] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsWrapRef = useRef(null);

  useEffect(() => {
    if (!settingsOpen) return;
    const onDown = (e) => {
      const el = settingsWrapRef.current;
      if (!el) return;
      if (el.contains(e.target)) return;
      setSettingsOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [settingsOpen]);

  useEffect(() => {
    setSettingsOpen(false);
  }, [pathname]);

  const toggle = () => {
    setWidth(w => (w >= SIDEBAR_EXPANDED_THRESHOLD ? SIDEBAR_MIN_WIDTH : SIDEBAR_MAX_WIDTH));
  };

  const startResize = (e) => {
    e.preventDefault();
    setResizing(true);
    const startX = e.clientX;
    const startW = width;

    const onMove = (ev) => {
      const next = Math.min(
        SIDEBAR_MAX_WIDTH,
        Math.max(SIDEBAR_MIN_WIDTH, Math.round(startW + (ev.clientX - startX)))
      );
      setWidth(next);
    };

    const onUp = () => {
      setResizing(false);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <aside
      className={`hidden lg:flex lg:flex-col lg:shrink-0 lg:h-screen relative z-50 bg-cockpit-panel/60 backdrop-blur-xl border-r border-cockpit-border shadow-[0_8px_30px_rgba(0,0,0,0.25)] ${resizing ? '' : 'transition-[width] duration-200 ease-out'}`}
      style={{ width }}
    >
      <div className="px-3 pt-4 pb-3">
        {expanded ? (
          <VectorFullLogo />
        ) : (
          <div className="flex justify-center">
            <div className="h-9 w-9 rounded-xl bg-[rgb(var(--overlay)/0.06)] border border-cockpit-border flex items-center justify-center">
              <VectorMark className="h-5 w-5 text-white" />
            </div>
          </div>
        )}
      </div>

      <nav className="px-2 pb-3 flex-1 overflow-y-auto">
        <div className="space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
            const active = pathname === to;
            return (
              <Link
                key={to}
                to={to}
                className={`group flex items-center gap-3 rounded-xl px-3 py-2 transition-[transform,color,background-color] duration-200 ${
                  active
                    ? 'bg-[rgb(var(--overlay)/0.07)] text-white'
                    : 'text-gray-500 hover:text-white hover:bg-[rgb(var(--overlay)/0.06)]'
                } ${expanded ? 'hover:translate-x-[5px]' : 'justify-center'}`}
                title={expanded ? undefined : label}
              >
                <Icon size={expanded ? 24 : 20} className={active ? 'text-white' : 'text-gray-500 group-hover:text-white'} />
                {expanded && <span className="text-sm font-semibold truncate">{label}</span>}
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="p-2 space-y-2">
        <div ref={settingsWrapRef} className="relative">
          <button
            type="button"
            onClick={() => setSettingsOpen(v => !v)}
            className={`w-full flex items-center gap-3 rounded-xl px-3 py-2 bg-[rgb(var(--overlay)/0.06)] hover:bg-[rgb(var(--overlay)/0.10)] transition-colors ${
              expanded ? '' : 'justify-center'
            }`}
            title="Settings"
          >
            <div className="h-9 w-9 rounded-full bg-[rgb(var(--overlay)/0.08)] border border-cockpit-border flex items-center justify-center">
              <Settings size={expanded ? 20 : 18} className="text-white" />
            </div>
            {expanded && (
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white truncate">Settings</p>
                <p className="text-xs text-gray-500 truncate">Theme & account</p>
              </div>
            )}
            {expanded && <ChevronRight size={16} className="text-gray-500" />}
          </button>

          <div
            className={`absolute bottom-12 z-[9999] left-full ml-2 transition-[opacity,transform] duration-150 ease-out origin-bottom-left ${
              settingsOpen ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto' : 'opacity-0 translate-y-1 scale-[0.98] pointer-events-none'
            }`}
          >
            <div className="w-60 rounded-2xl border border-cockpit-border bg-cockpit-card/90 backdrop-blur-xl shadow-[0_18px_50px_rgba(0,0,0,0.45)] overflow-hidden">
              <button
                type="button"
                onClick={() => { setTheme('dark'); setSettingsOpen(false); }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs text-gray-200 hover:bg-[rgb(var(--overlay)/0.06)]"
              >
                <Moon size={14} className={theme === 'dark' ? 'text-cockpit-glow' : 'text-gray-400'} />
                <span className="font-semibold">Dark Mode</span>
              </button>
              <button
                type="button"
                onClick={() => { setTheme('light'); setSettingsOpen(false); }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs text-gray-200 hover:bg-[rgb(var(--overlay)/0.06)]"
              >
                <Sun size={14} className={theme === 'light' ? 'text-cockpit-glow' : 'text-gray-400'} />
                <span className="font-semibold">Light Mode</span>
              </button>
              <div className="border-t border-cockpit-border" />
              <button
                type="button"
                onClick={async () => {
                  setSettingsOpen(false);
                  const ok = await window.vectorConfirm?.({
                    title: 'Logout?',
                    message: 'Are you sure you want to logout?',
                    confirmText: 'Logout',
                    cancelText: 'Cancel',
                    variant: 'danger',
                  });
                  if (ok) navigate('/logout');
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs text-gray-200 hover:bg-[rgb(var(--overlay)/0.06)]"
              >
                <LogOut size={14} className="text-gray-400" />
                <span className="font-semibold">Logout</span>
              </button>
            </div>
          </div>
        </div>

        <button
          onClick={toggle}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-cockpit-border bg-[rgb(var(--overlay)/0.06)] hover:bg-[rgb(var(--overlay)/0.10)] text-gray-300 py-2"
          title={expanded ? 'Collapse' : 'Expand'}
        >
          {expanded ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
          {expanded && <span className="text-xs font-semibold">Collapse</span>}
        </button>
      </div>
      <div
        onMouseDown={startResize}
        onDoubleClick={toggle}
        className="absolute top-0 right-0 h-full w-2 cursor-col-resize"
      />
    </aside>
  );
}

function TopHeader({ rightRailOpen, onToggleRightRail, currentUser, onUpdateUser }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [accountOpen, setAccountOpen] = useState(false);
  const avatarInputRef = useRef(null);
  const accountWrapRef = useRef(null);

  useEffect(() => {
    if (!accountOpen) return;
    const onDown = (e) => {
      const el = accountWrapRef.current;
      if (!el) return;
      if (el.contains(e.target)) return;
      setAccountOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [accountOpen]);

  useEffect(() => {
    setAccountOpen(false);
  }, [pathname]);

  const displayName = String(currentUser?.name || currentUser?.username || 'User');
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(s => s[0])
    .join('')
    .toUpperCase();

  const setAvatarFromFile = async (file) => {
    if (!file) return;
    if (!file.type || !file.type.startsWith('image/')) return;
    if (file.size > 2_000_000) return;
    onUpdateUser?.({ avatarFile: file });
  };

  return (
    <header className="hidden lg:grid grid-cols-[auto,1fr,auto] items-center h-20 px-5 sticky top-0 z-50">
      <button
        type="button"
        className="h-14 px-3 rounded-2xl border border-cockpit-border bg-cockpit-panel/65 backdrop-blur-xl shadow-[0_10px_30px_rgba(0,0,0,0.18)] inline-flex items-center hover:bg-cockpit-panel/80 transition-colors"
      >
        <VectorFullLogo className="scale-[0.92] origin-left" />
      </button>

      <nav className="justify-self-center max-w-[620px] w-full rounded-full border border-cockpit-border bg-cockpit-panel/62 backdrop-blur-2xl shadow-[0_20px_50px_rgba(0,0,0,0.22)] px-2 py-1.5 overflow-x-auto hide-scrollbar">
        <div className="flex items-center gap-1 whitespace-nowrap">
          {TOP_NAV_ITEMS.map(item => {
            const active = pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`rounded-full px-4 py-2 text-xs font-extrabold transition-all ${
                  active
                    ? 'bg-[rgb(var(--overlay)/0.14)] text-gray-200 shadow-[0_6px_18px_rgba(0,0,0,0.20)]'
                    : 'text-gray-500 hover:text-gray-200 hover:bg-[rgb(var(--overlay)/0.08)]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="flex items-center gap-2">
        <div className="hidden 2xl:flex items-center gap-2 px-3 py-2 rounded-2xl border border-cockpit-border bg-cockpit-panel/65 backdrop-blur-xl shadow-[0_10px_30px_rgba(0,0,0,0.18)]">
          <Search size={14} className="text-gray-500" />
          <input
            placeholder="Search"
            className="bg-transparent outline-none text-xs font-semibold text-gray-200 placeholder:text-gray-500 w-40"
          />
        </div>
        <button
          type="button"
          onClick={onToggleRightRail}
          className={`h-11 w-11 rounded-2xl border border-cockpit-border backdrop-blur-xl shadow-[0_10px_30px_rgba(0,0,0,0.18)] flex items-center justify-center transition-colors ${
            rightRailOpen ? 'bg-[rgb(var(--overlay)/0.12)] text-cockpit-glow' : 'bg-cockpit-panel/65 text-gray-300 hover:bg-cockpit-panel/85'
          }`}
          title="Toggle panel"
        >
          <PanelRight size={16} />
        </button>

        <div ref={accountWrapRef} className="relative">
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              setAvatarFromFile(f).catch(() => {});
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => setAccountOpen(v => !v)}
            className="h-11 w-11 rounded-2xl border border-cockpit-border bg-cockpit-panel/65 backdrop-blur-xl shadow-[0_10px_30px_rgba(0,0,0,0.18)] overflow-hidden flex items-center justify-center hover:bg-cockpit-panel/85 transition-colors"
            title="Profile"
          >
            {currentUser?.avatarDataUrl ? (
              <img src={currentUser.avatarDataUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="text-xs font-extrabold text-gray-200">{initials || 'U'}</span>
            )}
          </button>

          <div
            className={`absolute right-0 top-[52px] z-[9999] w-[360px] transition-[opacity,transform] duration-150 ease-out origin-top-right ${
              accountOpen ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto' : 'opacity-0 -translate-y-1 scale-[0.98] pointer-events-none'
            }`}
          >
            <div className="rounded-2xl border border-cockpit-border bg-cockpit-card/92 backdrop-blur-xl shadow-[0_18px_55px_rgba(0,0,0,0.35)] overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between border-b border-cockpit-border">
                <p className="text-xs font-semibold text-gray-300">Profile</p>
                <button
                  type="button"
                  onClick={() => setAccountOpen(false)}
                  className="h-8 w-8 rounded-xl border border-cockpit-border bg-[rgb(var(--overlay)/0.06)] hover:bg-[rgb(var(--overlay)/0.10)] flex items-center justify-center"
                  title="Close"
                >
                  <X size={14} className="text-gray-400" />
                </button>
              </div>

              <div className="p-4">
                <div className="flex items-center gap-3">
                  <div className="relative h-16 w-16 rounded-2xl border border-cockpit-border bg-[rgb(var(--overlay)/0.06)] overflow-hidden flex items-center justify-center shrink-0">
                    {currentUser?.avatarDataUrl ? (
                      <img src={currentUser.avatarDataUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <span className="text-sm font-extrabold text-gray-200">{initials || 'U'}</span>
                    )}
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      className="absolute -bottom-2 -right-2 h-9 w-9 rounded-2xl border border-cockpit-border bg-cockpit-panel/90 backdrop-blur-xl shadow-[0_10px_30px_rgba(0,0,0,0.22)] flex items-center justify-center hover:bg-cockpit-panel transition-colors"
                      title="Change photo"
                    >
                      <PenLine size={14} className="text-gray-200" />
                    </button>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-gray-200 truncate">{displayName}</p>
                    <p className="text-xs text-gray-500 truncate">@{String(currentUser?.username || '').toLowerCase() || '—'}</p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-cockpit-border bg-[rgb(var(--overlay)/0.06)] px-3 py-2.5">
                    <p className="text-[10px] font-semibold text-gray-500">Age</p>
                    <p className="text-xs font-semibold text-gray-200 mt-0.5">{currentUser?.age ? String(currentUser.age) : '—'}</p>
                  </div>
                  <div className="rounded-2xl border border-cockpit-border bg-[rgb(var(--overlay)/0.06)] px-3 py-2.5">
                    <p className="text-[10px] font-semibold text-gray-500">Gender</p>
                    <p className="text-xs font-semibold text-gray-200 mt-0.5">{currentUser?.gender ? String(currentUser.gender) : '—'}</p>
                  </div>
                  <div className="rounded-2xl border border-cockpit-border bg-[rgb(var(--overlay)/0.06)] px-3 py-2.5 col-span-2">
                    <p className="text-[10px] font-semibold text-gray-500">College</p>
                    <p className="text-xs font-semibold text-gray-200 mt-0.5 truncate">{currentUser?.college ? String(currentUser.college) : '—'}</p>
                  </div>
                  <div className="rounded-2xl border border-cockpit-border bg-[rgb(var(--overlay)/0.06)] px-3 py-2.5 col-span-2">
                    <p className="text-[10px] font-semibold text-gray-500">Email</p>
                    <p className="text-xs font-semibold text-gray-200 mt-0.5 truncate">{currentUser?.email ? String(currentUser.email) : '—'}</p>
                  </div>
                  <div className="rounded-2xl border border-cockpit-border bg-[rgb(var(--overlay)/0.06)] px-3 py-2.5 col-span-2">
                    <p className="text-[10px] font-semibold text-gray-500">Phone</p>
                    <p className="text-xs font-semibold text-gray-200 mt-0.5 truncate">{currentUser?.phone ? String(currentUser.phone) : '—'}</p>
                  </div>
                </div>

                {!!currentUser?.bio && (
                  <div className="mt-3 rounded-2xl border border-cockpit-border bg-[rgb(var(--overlay)/0.06)] px-3 py-2.5">
                    <p className="text-[10px] font-semibold text-gray-500">Bio</p>
                    <p className="text-xs text-gray-200 mt-1 leading-relaxed">{String(currentUser.bio)}</p>
                  </div>
                )}

                <div className="mt-4 pt-4 border-t border-cockpit-border flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => { setAccountOpen(false); navigate('/profile?tab=settings'); }}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl border border-cockpit-border bg-[rgb(var(--overlay)/0.06)] hover:bg-[rgb(var(--overlay)/0.10)] px-3 py-2.5 text-xs font-semibold text-gray-200 transition-colors"
                  >
                    <Settings size={14} className="text-gray-400" />
                    Settings
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setAccountOpen(false);
                      const ok = await window.vectorConfirm?.({
                        title: 'Logout?',
                        message: 'Are you sure you want to logout?',
                        confirmText: 'Logout',
                        cancelText: 'Cancel',
                        variant: 'danger',
                      });
                      if (ok) navigate('/logout');
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl border border-cockpit-border bg-[rgb(var(--overlay)/0.06)] hover:bg-[rgb(var(--overlay)/0.10)] px-3 py-2.5 text-xs font-semibold text-gray-200 transition-colors"
                  >
                    <LogOut size={14} className="text-gray-400" />
                    Logout
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}

function RightRail({ open }) {
  const location = useLocation();

  const quickActions = [
    { to: '/create-card', label: 'Create Card', icon: FileText },
    { to: '/quiz?daily=true', label: 'Mock Test', icon: Target },
    { to: '/rag-setup', label: 'Generate (RAG)', icon: Sparkles },
    { to: '/my-pdfs', label: 'Upload PDF', icon: Upload },
  ];

  if (!open) return null;

  return (
    <aside className="hidden xl:block w-[360px] h-screen overflow-y-auto">
      <div className="h-full m-3 rounded-2xl border border-cockpit-border bg-cockpit-panel/60 backdrop-blur-xl shadow-[0_12px_40px_rgba(0,0,0,0.25)] p-4 space-y-4">
        <div className="rounded-2xl border border-cockpit-border bg-[rgb(var(--overlay)/0.06)] p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-gray-300">Study Metrics</p>
            <p className="text-[10px] text-gray-500 truncate">{location.pathname}</p>
          </div>
          <div className="grid grid-cols-3 gap-3 mt-4">
            <MetricTile label="Streak" value="—" />
            <MetricTile label="Today" value="—" />
            <MetricTile label="Progress" value="—" />
          </div>
        </div>

        <div className="rounded-2xl border border-cockpit-border bg-[rgb(var(--overlay)/0.06)] p-4">
          <p className="text-xs font-semibold text-gray-300">Quick Actions</p>
          <div className="grid grid-cols-2 gap-2 mt-3">
            {quickActions.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className="rounded-xl border border-cockpit-border bg-[rgb(var(--overlay)/0.06)] hover:bg-[rgb(var(--overlay)/0.10)] px-3 py-3 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Icon size={16} className="text-cockpit-glow" />
                  <span className="text-xs font-semibold text-gray-200">{label}</span>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-cockpit-border bg-[rgb(var(--overlay)/0.06)] p-4">
          <p className="text-xs font-semibold text-gray-300">Next Up</p>
          <div className="mt-3 space-y-2">
            <div className="rounded-xl border border-cockpit-border bg-[rgb(var(--overlay)/0.06)] px-3 py-3">
              <p className="text-xs text-gray-400">Resume your plan</p>
              <p className="text-sm font-semibold text-gray-200 mt-1">Study Plan</p>
              <Link to="/study-plan" className="inline-flex mt-2 text-xs font-semibold text-cockpit-glow">
                Open
              </Link>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}

function MetricTile({ label, value }) {
  return (
    <div className="rounded-xl border border-cockpit-border bg-[rgb(var(--overlay)/0.06)] px-3 py-3">
      <p className="text-[10px] text-gray-500">{label}</p>
      <p className="text-lg font-semibold font-mono text-gray-200 mt-1 leading-none">{value}</p>
    </div>
  );
}

function AnimatedRoutes({ children }) {
  const location = useLocation();
  return (
    <div key={location.key} className="page-slide-in">
      {children}
    </div>
  );
}

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white/5 p-5">
            <p className="text-sm font-semibold text-gray-200">Something went wrong</p>
            <p className="text-xs text-gray-500 mt-1">Refresh the page. If it keeps happening, check the Console error.</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 w-full rounded-xl border border-white/10 bg-[rgb(var(--overlay)/0.06)] hover:bg-[rgb(var(--overlay)/0.10)] px-4 py-2 text-xs font-semibold text-gray-200"
            >
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function RequireAuth({ children, session, ready }) {
  const location = useLocation();
  if (!ready) return null;
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

function Logout() {
  const navigate = useNavigate();
  useEffect(() => {
    const run = async () => {
      try {
        await supabase?.auth.signOut();
      } catch {}
      navigate('/', { replace: true });
    };
    run();
  }, [navigate]);
  return null;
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
        <ChevronDownIcon open={open} />
      </button>

      <div className={`absolute left-0 right-0 mt-2 rounded-2xl border border-cockpit-border bg-cockpit-card/95 backdrop-blur-xl overflow-hidden ${open ? 'block' : 'hidden'}`}>
        <div className="max-h-56 overflow-y-auto py-1">
          {options.map((o, idx) => (
            <button
              key={`${o.value}-${idx}`}
              type="button"
              onClick={() => { onChange(o.value); setOpen(false); }}
              className={`w-full text-left px-3 py-2 text-xs font-semibold hover:bg-[rgb(var(--overlay)/0.06)] ${
                String(o.value) === String(value) ? 'bg-[rgb(var(--overlay)/0.06)] text-amber-200' : 'text-gray-200'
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

function ChevronDownIcon({ open }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className={`text-gray-500 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true">
      <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Verified() {
  const navigate = useNavigate();
  const location = useLocation();
  const [status, setStatus] = useState('checking');
  const [detail, setDetail] = useState('');
  const [hasSession, setHasSession] = useState(false);
  const [pendingApplied, setPendingApplied] = useState(false);

  useEffect(() => {
    const run = async () => {
      if (!isSupabaseConfigured() || !supabase) {
        setStatus('error');
        setDetail('Supabase is not configured.');
        return;
      }

      const params = new URLSearchParams(location.search);
      const code = params.get('code');
      const err = params.get('error_description') || params.get('error');

      if (err) {
        setStatus('error');
        setDetail(String(err));
        return;
      }

      try {
        if (code) {
          const { error: exErr } = await supabase.auth.exchangeCodeForSession(code);
          if (exErr) throw exErr;
        }
        const { data } = await supabase.auth.getSession();
        setHasSession(!!data?.session);
        setStatus('success');
        setDetail('Your email is verified.');
      } catch (e) {
        setStatus('error');
        setDetail('Could not verify this link. Try signing in again.');
      }
    };
    run();
  }, [location.search]);

  useEffect(() => {
    if (status !== 'success') return;
    if (!hasSession) return;
    if (pendingApplied) return;
    const run = async () => {
      try {
        const raw = localStorage.getItem('vector.pendingProfile');
        if (!raw) return setPendingApplied(true);
        const parsed = JSON.parse(raw);
        const { data: userData } = await supabase.auth.getUser();
        const userId = userData?.user?.id;
        if (!userId) return setPendingApplied(true);
        const patch = {
          user_id: userId,
          username: parsed?.username ? String(parsed.username).trim().toLowerCase() : undefined,
          name: parsed?.name ? String(parsed.name).trim() : undefined,
          phone: parsed?.phone ? String(parsed.phone).replace(/\D/g, '') : undefined,
          gender: parsed?.gender ? String(parsed.gender) : undefined,
          college: parsed?.college ? String(parsed.college) : undefined,
          age: parsed?.age == null ? undefined : Number(parsed.age),
          bio: parsed?.bio ? String(parsed.bio) : undefined,
          avatar_path: parsed?.avatar_path ? String(parsed.avatar_path) : undefined,
        };
        Object.keys(patch).forEach((k) => {
          if (patch[k] === undefined || patch[k] === '') delete patch[k];
        });
        if (Object.keys(patch).length > 1) {
          await supabase.from('profiles').upsert(patch, { onConflict: 'user_id' });
        }
        localStorage.removeItem('vector.pendingProfile');
      } catch {}
      setPendingApplied(true);
    };
    run();
  }, [hasSession, pendingApplied, status]);

  return (
    <div className="min-h-screen bg-[#0B0B0C] px-4 py-10 flex items-center justify-center relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 dust-layer opacity-[0.45]" />
      <div className="pointer-events-none absolute -top-40 -left-32 w-[520px] h-[520px] bg-[radial-gradient(circle_at_center,_rgba(59,130,246,0.22),_transparent_65%)] opacity-40" />
      <div className="pointer-events-none absolute -bottom-48 right-[-120px] w-[560px] h-[560px] bg-[radial-gradient(circle_at_center,_rgba(14,165,233,0.16),_transparent_65%)] opacity-60" />
      <div className="w-full max-w-md">
        <div className="rounded-3xl bg-[#161618]/75 border border-white/10 p-6 shadow-[0_26px_80px_rgba(0,0,0,0.55)] backdrop-blur-2xl relative z-10">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-gray-500">Vector</p>
              <h1 className="mt-2 font-extrabold tracking-tight leading-[1.05]">Account verification</h1>
              <p className="mt-3 text-base text-gray-400 leading-relaxed">
                {status === 'checking' ? 'Verifying your account…' : (detail || '')}
              </p>
            </div>
            <div className={`h-12 w-12 rounded-2xl flex items-center justify-center border ${status === 'success' ? 'bg-emerald-500/10 border-emerald-500/20' : status === 'error' ? 'bg-red-500/10 border-red-500/20' : 'bg-[#0F0F10] border-white/10'}`}>
              <VectorMark className="h-6 w-6 text-white/85" />
            </div>
          </div>

          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={() => navigate(hasSession ? '/app' : '/login', { replace: true })}
              className="w-full rounded-2xl bg-amber-500 text-black py-3 text-base font-semibold hover:bg-amber-400 transition-colors"
            >
              Continue
            </button>
            <button
              type="button"
              onClick={() => navigate('/', { replace: true })}
              className="w-full rounded-2xl border border-white/10 bg-[rgb(var(--overlay)/0.06)] hover:bg-[rgb(var(--overlay)/0.10)] px-4 py-3 text-sm font-semibold text-gray-200"
            >
              Back to home
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const publicPaths = location.pathname === '/' || location.pathname === '/login' || location.pathname === '/signup' || location.pathname === '/verified';
  const [session, setSession] = useState(null);
  const [sessionReady, setSessionReady] = useState(false);
  useTimeTracker(!publicPaths && !!session);
  const [sidebarWidth, setSidebarWidth] = useState(220);
  const [rightRailOpen, setRightRailOpen] = useState(false);
  const [theme, setTheme] = useState('dark');
  const [currentUser, setCurrentUser] = useState(null);
  const [currentUserReady, setCurrentUserReady] = useState(false);
  const [profileGateOpen, setProfileGateOpen] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileGateError, setProfileGateError] = useState('');
  const [profileDraft, setProfileDraft] = useState({
    name: '',
    username: '',
    phone: '',
    age: '',
    gender: '',
    college: '',
    collegeOther: '',
    bio: '',
  });
  const [toasts, setToasts] = useState([]);
  const toastSeq = useRef(1);
  const toastPushRef = useRef(null);
  const [confirmState, setConfirmState] = useState({ open: false, title: '', message: '', confirmText: '', cancelText: '', variant: 'danger' });
  const confirmResolveRef = useRef(null);
  const mainOverflow = location.pathname === '/chat' ? 'lg:overflow-hidden' : 'lg:overflow-y-auto';
  const oauthOnboard = useMemo(() => new URLSearchParams(location.search).get('onboard') === '1', [location.search]);

  toastPushRef.current = (input) => {
    const raw = typeof input === 'string' ? { message: input } : (input && typeof input === 'object' ? input : { message: 'Something went wrong' });
    const variant = raw.variant === 'success' || raw.variant === 'error' || raw.variant === 'info' ? raw.variant : 'info';
    const title = raw.title ? String(raw.title) : '';
    const message = raw.message ? String(raw.message) : '';
    const id = toastSeq.current++;
    setToasts(prev => [...prev, { id, variant, title, message }].slice(-4));
    const ttl = variant === 'error' ? 5200 : 3600;
    window.setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, ttl);
  };

  useEffect(() => {
    const fn = (input) => toastPushRef.current?.(input);
    window.vectorToast = fn;
    return () => {
      if (window.vectorToast === fn) delete window.vectorToast;
    };
  }, []);

  useEffect(() => {
    const fn = (input) => new Promise((resolve) => {
      const raw = input && typeof input === 'object' ? input : { message: String(input || '') };
      confirmResolveRef.current = resolve;
      setConfirmState({
        open: true,
        title: raw.title ? String(raw.title) : 'Confirm',
        message: raw.message ? String(raw.message) : '',
        confirmText: raw.confirmText ? String(raw.confirmText) : 'Confirm',
        cancelText: raw.cancelText ? String(raw.cancelText) : 'Cancel',
        variant: raw.variant === 'danger' ? 'danger' : 'primary',
      });
    });
    window.vectorConfirm = fn;
    return () => {
      if (window.vectorConfirm === fn) delete window.vectorConfirm;
    };
  }, []);

  const closeConfirm = (result) => {
    const resolve = confirmResolveRef.current;
    confirmResolveRef.current = null;
    setConfirmState({ open: false, title: '', message: '', confirmText: '', cancelText: '', variant: 'danger' });
    resolve?.(!!result);
  };

  useEffect(() => {
    const path = location.pathname;
    const titles = {
      '/': 'Vector | Landing',
      '/login': 'Vector | Sign in',
      '/signup': 'Vector | Create account',
      '/app': 'Vector | Feed',
      '/explore': 'Vector | Explore',
      '/quiz': 'Vector | Quiz',
      '/library': 'Vector | Library',
      '/my-pdfs': 'Vector | PDFs',
      '/chat': 'Vector | Chat',
      '/flashcards': 'Vector | Flashcards',
      '/exam': 'Vector | Exam',
      '/profile': 'Vector | Progress',
      '/study-plan': 'Vector | Study Plan',
      '/answer-practice': 'Vector | Answer Practice',
      '/rag-setup': 'Vector | RAG Setup',
      '/create-card': 'Vector | Create Card',
      '/import': 'Vector | Import',
      '/import-pdfs': 'Vector | Import PDFs',
      '/materials': 'Vector | Study Materials',
      '/revision': 'Vector | Revision',
    };
    const match = titles[path] || 'Vector';
    if (document.title !== match) document.title = match;
  }, [location.pathname]);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setSessionReady(true);
      return;
    }
    let unsub = null;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data?.session || null);
      setSessionReady(true);
    }).catch(() => {
      setSession(null);
      setSessionReady(true);
    });
    const sub = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s || null);
      setSessionReady(true);
    });
    unsub = () => sub?.data?.subscription?.unsubscribe?.();
    return () => unsub?.();
  }, []);

  const refreshCurrentUser = async (s) => {
    const sess = s || session;
    setCurrentUserReady(false);
    if (!sess?.user?.id || !supabase) {
      setCurrentUser(null);
      setCurrentUserReady(true);
      return;
    }
    const meta = sess.user.user_metadata && typeof sess.user.user_metadata === 'object' ? sess.user.user_metadata : {};
    const metaName = String(meta.full_name || meta.name || '').trim();
    const metaUsername = String(meta.username || '').trim().toLowerCase();
    const metaPhone = String(meta.phone || '').trim();
    const metaGender = String(meta.gender || '').trim();
    const metaCollege = String(meta.college || '').trim();
    const metaBio = String(meta.bio || '').trim();
    const metaAvatar = String(meta.avatar_path || '').trim();
    const metaAge = meta.age == null ? null : Number(meta.age);

    let { data } = await supabase
      .from('profiles')
      .select('user_id, username, name, age, gender, college, phone, avatar_path, bio, role')
      .eq('user_id', sess.user.id)
      .maybeSingle();

    const fillPatch = { user_id: sess.user.id };
    if (!data?.name && metaName) fillPatch.name = metaName;
    if (!data?.username && metaUsername) fillPatch.username = metaUsername;
    if (!data?.phone && metaPhone) fillPatch.phone = String(metaPhone).replace(/\D/g, '');
    if (!data?.gender && metaGender) fillPatch.gender = metaGender;
    if (!data?.college && metaCollege) fillPatch.college = metaCollege;
    if (!data?.bio && metaBio) fillPatch.bio = metaBio;
    if (!data?.avatar_path && metaAvatar) fillPatch.avatar_path = metaAvatar;
    if (data?.age == null && metaAge != null && Number.isFinite(metaAge)) fillPatch.age = metaAge;

    if (!data || Object.keys(fillPatch).length > 1) {
      try {
        await supabase.from('profiles').upsert(fillPatch, { onConflict: 'user_id' });
      } catch {}
      const { data: next } = await supabase
        .from('profiles')
        .select('user_id, username, name, age, gender, college, phone, avatar_path, bio, role')
        .eq('user_id', sess.user.id)
        .maybeSingle();
      data = next || data || null;
    }

    let avatarValue = String(data?.avatar_path || metaAvatar || '').trim();
    if (isDataUrl(avatarValue)) {
      try {
        const blob = dataUrlToBlob(avatarValue);
        const uploaded = await uploadAvatarToBucket({ userId: sess.user.id, blob, contentType: blob.type || 'image/jpeg' });
        await supabase.from('profiles').update({ avatar_path: uploaded.objectPath }).eq('user_id', sess.user.id);
        avatarValue = uploaded.objectPath;
        data = { ...(data || {}), avatar_path: uploaded.objectPath };
      } catch {}
    }

    let avatarUrl = '';
    if (isDataUrl(avatarValue) || isHttpUrl(avatarValue)) avatarUrl = avatarValue;
    else if (avatarValue) {
      for (const bucket of AVATAR_BUCKET_CANDIDATES) {
        const url = await getAvatarUrlFromStorage(bucket, avatarValue);
        if (url) {
          avatarUrl = url;
          break;
        }
      }
    }

    setCurrentUser({
      ...(data || { user_id: sess.user.id }),
      email: sess.user.email || '',
      username: String(data?.username || metaUsername || ''),
      name: (data?.name ? String(data.name) : '') || metaName || '',
      age: data?.age ?? (Number.isFinite(metaAge) ? metaAge : null),
      gender: String(data?.gender || metaGender || ''),
      college: String(data?.college || metaCollege || ''),
      phone: String(data?.phone || metaPhone || ''),
      bio: String(data?.bio || metaBio || ''),
      avatarDataUrl: avatarUrl,
    });
    setCurrentUserReady(true);
  };

  const updateCurrentUser = async (patch) => {
    if (!session?.user?.id || !supabase) return;
    const dbPatch = { ...patch };
    const avatarFile = dbPatch.avatarFile;
    delete dbPatch.avatarFile;

    if (avatarFile) {
      try {
        const { blob, contentType } = await compressImageToJpegBlob(avatarFile, 512, 0.86);
        const uploaded = await uploadAvatarToBucket({ userId: session.user.id, blob, contentType });
        dbPatch.avatar_path = uploaded.objectPath;
      } catch (e) {
        const msg = typeof e === 'object' && e
          ? String(e.message || e.error_description || e.error || '')
          : String(e || '');
        window.vectorToast?.({ variant: 'error', title: 'Avatar upload failed', message: msg || 'Could not upload profile picture.' });
      }
    } else if ('avatarDataUrl' in dbPatch) {
      const next = dbPatch.avatarDataUrl;
      delete dbPatch.avatarDataUrl;
      if (isDataUrl(next)) {
        try {
          const blob = dataUrlToBlob(next);
          const uploaded = await uploadAvatarToBucket({ userId: session.user.id, blob, contentType: blob.type || 'image/jpeg' });
          dbPatch.avatar_path = uploaded.objectPath;
        } catch (e) {
          dbPatch.avatar_path = next;
        }
      } else {
        dbPatch.avatar_path = next;
      }
    }
    await supabase.from('profiles').upsert({ user_id: session.user.id, ...dbPatch }, { onConflict: 'user_id' });
    await refreshCurrentUser();
  };

  useEffect(() => {
    try {
      const saved = localStorage.getItem('vector.theme');
      if (saved === 'light' || saved === 'dark') setTheme(saved);
    } catch {}
  }, []);

  useEffect(() => {
    refreshCurrentUser();
  }, [location.pathname, session?.user?.id]);

  const profileNeedsCompletion = useMemo(() => {
    if (!sessionReady || !session?.user?.id || !currentUserReady) return false;
    const u = currentUser || {};
    const username = String(u.username || '').trim();
    const name = String(u.name || '').trim();
    const phone = String(u.phone || '').trim();
    const gender = String(u.gender || '').trim();
    const college = String(u.college || '').trim();
    return !username || !name || !phone || !gender || !college;
  }, [currentUser, currentUserReady, session?.user?.id, sessionReady]);

  useEffect(() => {
    if (!sessionReady) return;
    if (!session?.user?.id) {
      setProfileGateOpen(false);
      setProfileGateError('');
      return;
    }
    if (!currentUserReady) return;
    if (!oauthOnboard) {
      setProfileGateOpen(false);
      setProfileGateError('');
      return;
    }
    if (!isGoogleUser(session.user)) {
      setProfileGateOpen(false);
      setProfileGateError('');
      return;
    }
    if (!profileNeedsCompletion) {
      setProfileGateOpen(false);
      setProfileGateError('');
      return;
    }
    setProfileGateOpen(true);
  }, [currentUserReady, oauthOnboard, profileNeedsCompletion, session?.user?.id, sessionReady]);

  useEffect(() => {
    if (!oauthOnboard) return;
    if (!sessionReady || !session?.user?.id || !currentUserReady) return;
    if (!isGoogleUser(session.user) || !profileNeedsCompletion) {
      navigate(location.pathname, { replace: true });
    }
  }, [currentUserReady, location.pathname, navigate, oauthOnboard, profileNeedsCompletion, session?.user?.id, sessionReady]);

  useEffect(() => {
    if (!profileGateOpen) return;
    const u = currentUser || {};
    setProfileDraft({
      name: String(u.name || '').trim(),
      username: String(u.username || '').trim(),
      phone: String(u.phone || '').trim(),
      age: u.age == null ? '' : String(u.age),
      gender: String(u.gender || ''),
      college: String(u.college || ''),
      collegeOther: '',
      bio: String(u.bio || ''),
    });
    setProfileGateError('');
  }, [profileGateOpen, currentUser]);

  const saveProfileGate = async () => {
    setProfileGateError('');
    const name = String(profileDraft.name || '').trim();
    const username = String(profileDraft.username || '').trim().toLowerCase();
    const phoneDigits = String(profileDraft.phone || '').replace(/\D/g, '');
    const gender = String(profileDraft.gender || '').trim();
    const ageRaw = String(profileDraft.age || '').trim();
    const ageNum = ageRaw ? Number(ageRaw) : null;
    const collegeChoice = String(profileDraft.college || '').trim();
    const college = collegeChoice === 'Other' ? String(profileDraft.collegeOther || '').trim() : collegeChoice;
    const bio = String(profileDraft.bio || '').trim();

    if (name.length < 3) return setProfileGateError('Name must be at least 3 characters.');
    if (!/^[a-z0-9_.]{3,20}$/.test(username)) return setProfileGateError('Username must be 3–20 characters (letters, numbers, _ or .).');
    if (phoneDigits.length < 8) return setProfileGateError('Phone number looks too short.');
    if (!gender) return setProfileGateError('Select your gender.');
    if (!college) return setProfileGateError('Select your college.');
    if (ageRaw) {
      if (!Number.isFinite(ageNum) || ageNum < 10 || ageNum > 100) return setProfileGateError('Enter a valid age (10–100) or leave it blank.');
    }

    setProfileSaving(true);
    try {
      await updateCurrentUser({
        name,
        username,
        phone: phoneDigits,
        gender,
        college,
        age: ageRaw ? ageNum : null,
        bio,
      });
      setProfileGateOpen(false);
      if (oauthOnboard) navigate(location.pathname, { replace: true });
      window.vectorToast?.({ variant: 'success', title: 'Profile saved', message: 'Your account details are updated.' });
    } catch (e) {
      setProfileGateError('Could not save profile. Please try again.');
    }
    setProfileSaving(false);
  };

  const logoutFromProfileGate = async () => {
    try {
      const keys = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k) continue;
        if (k === 'supabase.auth.token' || k.startsWith('sb-')) keys.push(k);
      }
      keys.forEach(k => localStorage.removeItem(k));
    } catch {}
    try {
      await supabase?.auth.signOut();
    } catch {}
    window.location.assign('/');
  };

  useEffect(() => {
    try {
      localStorage.setItem('vector.theme', theme);
    } catch {}
    const root = document.documentElement;
    root.dataset.theme = theme;
    if (theme === 'light') root.classList.add('theme-light');
    else root.classList.remove('theme-light');
  }, [theme]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('vector.sidebarWidth');
      if (!raw) return;
      const n = Number(raw);
      if (!Number.isFinite(n)) return;
      const clamped = Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, Math.round(n)));
      setSidebarWidth(Math.max(SIDEBAR_EXPANDED_THRESHOLD, clamped));
    } catch {}
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('vector.sidebarWidth', String(sidebarWidth));
    } catch {}
  }, [sidebarWidth]);

  if (publicPaths) {
    return (
      <>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/verified" element={<Verified />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <ToastViewport toasts={toasts} onDismiss={(id) => setToasts(prev => prev.filter(t => t.id !== id))} />
        <ConfirmDialog
          open={confirmState.open}
          title={confirmState.title}
          message={confirmState.message}
          confirmText={confirmState.confirmText}
          cancelText={confirmState.cancelText}
          variant={confirmState.variant}
          onCancel={() => closeConfirm(false)}
          onConfirm={() => closeConfirm(true)}
        />
      </>
    );
  }

  return (
    <RequireAuth session={session} ready={sessionReady}>
      <>
        {profileGateOpen && (
          <div className="fixed inset-0 z-[99997]">
            <div className="absolute inset-0 bg-black/70" />
            <div className="absolute inset-0 flex items-center justify-center p-4">
              <div className="w-full max-w-md rounded-3xl border border-cockpit-border bg-cockpit-card/95 backdrop-blur-2xl shadow-none overflow-hidden">
                <div className="px-5 py-4 border-b border-cockpit-border">
                  <p className="text-sm font-extrabold text-[rgb(var(--text-primary))]">Complete your profile</p>
                  <p className="text-xs text-[rgb(var(--text-muted))] mt-1">Add these details to continue.</p>
                </div>
                <div className="px-5 py-4 space-y-3">
                  <div className="rounded-2xl bg-[rgb(var(--overlay)/0.04)] border border-cockpit-border px-4 py-3">
                    <input
                      value={profileDraft.name}
                      onChange={(e) => setProfileDraft(p => ({ ...p, name: e.target.value }))}
                      placeholder="Full name"
                      className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full"
                      autoComplete="name"
                    />
                  </div>

                  <div className="rounded-2xl bg-[rgb(var(--overlay)/0.04)] border border-cockpit-border px-4 py-3">
                    <input
                      value={profileDraft.username}
                      onChange={(e) => setProfileDraft(p => ({ ...p, username: e.target.value }))}
                      placeholder="Username"
                      className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full"
                      autoComplete="username"
                    />
                  </div>

                  <div className="rounded-2xl bg-[rgb(var(--overlay)/0.04)] border border-cockpit-border px-4 py-3">
                    <input
                      value={profileDraft.phone}
                      onChange={(e) => setProfileDraft(p => ({ ...p, phone: e.target.value }))}
                      placeholder="Phone"
                      className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full"
                      autoComplete="tel"
                      inputMode="tel"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-[rgb(var(--overlay)/0.04)] border border-cockpit-border px-4 py-3">
                      <InlineSelectMenu
                        value={profileDraft.gender}
                        onChange={(v) => setProfileDraft(p => ({ ...p, gender: v }))}
                        placeholder="Gender"
                        options={[
                          { value: '', label: 'Gender' },
                          { value: 'Male', label: 'Male' },
                          { value: 'Female', label: 'Female' },
                          { value: 'Other', label: 'Other' },
                        ]}
                      />
                    </div>
                    <div className="rounded-2xl bg-[rgb(var(--overlay)/0.04)] border border-cockpit-border px-4 py-3">
                      <input
                        value={profileDraft.age}
                        onChange={(e) => setProfileDraft(p => ({ ...p, age: e.target.value }))}
                        placeholder="Age (optional)"
                        className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full"
                        inputMode="numeric"
                      />
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[rgb(var(--overlay)/0.04)] border border-cockpit-border px-4 py-3">
                    <InlineSelectMenu
                      value={profileDraft.college}
                      onChange={(v) => setProfileDraft(p => ({ ...p, college: v }))}
                      placeholder="College"
                      options={[
                        { value: '', label: 'College' },
                        { value: 'IIT Bombay', label: 'IIT Bombay' },
                        { value: 'IIT Delhi', label: 'IIT Delhi' },
                        { value: 'NIT Trichy', label: 'NIT Trichy' },
                        { value: 'BITS Pilani', label: 'BITS Pilani' },
                        { value: 'Other', label: 'Other' },
                      ]}
                    />
                  </div>

                  {profileDraft.college === 'Other' && (
                    <div className="rounded-2xl bg-[rgb(var(--overlay)/0.04)] border border-cockpit-border px-4 py-3">
                      <input
                        value={profileDraft.collegeOther}
                        onChange={(e) => setProfileDraft(p => ({ ...p, collegeOther: e.target.value }))}
                        placeholder="College name"
                        className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full"
                      />
                    </div>
                  )}

                  <div className="rounded-2xl bg-[rgb(var(--overlay)/0.04)] border border-cockpit-border px-4 py-3">
                    <textarea
                      value={profileDraft.bio}
                      onChange={(e) => setProfileDraft(p => ({ ...p, bio: e.target.value }))}
                      placeholder="Short bio (optional)"
                      className="bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-600 w-full resize-none"
                      rows={3}
                    />
                  </div>

                  {profileGateError && (
                    <div className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
                      {profileGateError}
                    </div>
                  )}
                </div>

                <div className="px-5 py-4 border-t border-cockpit-border">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={logoutFromProfileGate}
                      disabled={profileSaving}
                      className="flex-1 rounded-2xl border border-cockpit-border bg-[rgb(var(--overlay)/0.05)] hover:bg-[rgb(var(--overlay)/0.08)] py-3 text-sm font-semibold text-gray-200 transition-colors disabled:opacity-50"
                    >
                      Log out
                    </button>
                    <button
                      type="button"
                      onClick={saveProfileGate}
                      disabled={profileSaving}
                      className="flex-[1.4] rounded-2xl bg-amber-500 text-black py-3 text-sm font-semibold hover:bg-amber-400 transition-all duration-200 disabled:opacity-50"
                    >
                      {profileSaving ? 'Saving…' : 'Save & Continue'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="min-h-screen bg-cockpit-dark relative max-w-lg mx-auto lg:max-w-none lg:mx-0 lg:flex lg:h-screen lg:overflow-hidden">
        <DesktopSidebar width={sidebarWidth} setWidth={setSidebarWidth} theme={theme} setTheme={setTheme} />
        <div className="flex-1 min-w-0 lg:flex lg:h-screen">
          <main className={`flex-1 min-w-0 ${mainOverflow}`}>
            <TopHeader
              rightRailOpen={rightRailOpen}
              onToggleRightRail={() => setRightRailOpen(v => !v)}
              currentUser={currentUser}
              onUpdateUser={updateCurrentUser}
            />
            <ErrorBoundary>
              <AnimatedRoutes>
                <Routes>
                  <Route path="/logout" element={<Logout />} />
                  <Route path="/app" element={<Feed />} />
                  <Route path="/explore" element={<Explore />} />
                  <Route path="/quiz" element={<Quiz />} />
                  <Route path="/library" element={<Library />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/study/:id" element={<StudyCard />} />
                  <Route path="/revision" element={<Revision />} />
                  <Route path="/add" element={<AddContent />} />
                  <Route path="/exam" element={<ExamTracker />} />
                  <Route path="/topic-study" element={<TopicStudy />} />
                  <Route path="/flashcards" element={<Flashcards />} />
                  <Route path="/chat" element={<Chat />} />
                  <Route path="/import" element={<Import />} />
                  <Route path="/study-plan" element={<StudyPlan />} />
                  <Route path="/answer-practice" element={<AnswerPractice />} />
                  <Route path="/rag-setup" element={<RagSetup />} />
                  <Route path="/create-card" element={<CreateCard />} />
                  <Route path="/materials" element={<StudyMaterials />} />
                  <Route path="/import-pdfs" element={<ImportPdfs />} />
                  <Route path="/my-pdfs" element={<MyPdfs />} />
                  <Route path="*" element={<Navigate to="/app" replace />} />
                </Routes>
              </AnimatedRoutes>
            </ErrorBoundary>
          </main>
          <RightRail open={rightRailOpen} />
        </div>
        <BottomNav />
      </div>
        <ToastViewport toasts={toasts} onDismiss={(id) => setToasts(prev => prev.filter(t => t.id !== id))} />
        <ConfirmDialog
          open={confirmState.open}
          title={confirmState.title}
          message={confirmState.message}
          confirmText={confirmState.confirmText}
          cancelText={confirmState.cancelText}
          variant={confirmState.variant}
          onCancel={() => closeConfirm(false)}
          onConfirm={() => closeConfirm(true)}
        />
      </>
    </RequireAuth>
  );
}
