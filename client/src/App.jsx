import { Component, useEffect, useRef, useState } from 'react';
import { Routes, Route, useLocation, Link } from 'react-router-dom';
import { Home, Compass, FileText, Library as LibraryIcon, Upload, MessageCircle, Layers, User, Target, Sparkles, ChevronLeft, ChevronRight, PanelRight, Search, Sun, Moon, Settings } from 'lucide-react';
import BottomNav from './components/BottomNav';
import Feed from './pages/Feed';
import Explore from './pages/Explore';
import Quiz from './pages/Quiz';
import Library from './pages/Library';
import Profile from './pages/Profile';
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

const SIDEBAR_MIN_WIDTH = 72;
const SIDEBAR_MAX_WIDTH = 240;
const SIDEBAR_EXPANDED_THRESHOLD = 160;

const TOP_NAV_ITEMS = [
  { to: '/', label: 'Home' },
  { to: '/library', label: 'Library' },
  { to: '/exam', label: 'Exam' },
  { to: '/flashcards', label: 'Flashcards' },
  { to: '/chat', label: 'Chat' },
];

function useTimeTracker() {
  const location = useLocation();
  const lastLog = useRef(Date.now());

  useEffect(() => {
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
  }, [location.pathname]);

  // Also log on page change
  useEffect(() => {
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
  }, [location.pathname]);
}

const NAV_ITEMS = [
  { to: '/', label: 'Feed', icon: Home },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/quiz', label: 'Quiz', icon: FileText },
  { to: '/library', label: 'Library', icon: LibraryIcon },
  { to: '/my-pdfs', label: 'PDFs', icon: Upload },
  { to: '/chat', label: 'Ask', icon: MessageCircle },
  { to: '/flashcards', label: 'Cards', icon: Layers },
  { to: '/exam', label: 'Exam', icon: Target },
  { to: '/profile', label: 'Profile', icon: User, profile: true },
];

function DesktopSidebar({ width, setWidth, theme, setTheme }) {
  const { pathname } = useLocation();
  const expanded = width >= SIDEBAR_EXPANDED_THRESHOLD;
  const [profileOpen, setProfileOpen] = useState(false);

  const toggle = () => {
    setWidth(w => (w >= SIDEBAR_EXPANDED_THRESHOLD ? SIDEBAR_MIN_WIDTH : SIDEBAR_MAX_WIDTH));
  };

  const startResize = (e) => {
    e.preventDefault();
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
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <aside
      className="hidden lg:flex lg:flex-col lg:shrink-0 lg:h-screen relative bg-cockpit-panel/60 backdrop-blur-xl border-r border-cockpit-border shadow-[0_8px_30px_rgba(0,0,0,0.25)]"
      style={{ width }}
    >
      <div className="px-3 pt-4 pb-3">
        <div className={`flex items-center gap-2 ${expanded ? '' : 'justify-center'}`}>
          <div className="h-9 w-9 rounded-xl bg-[rgb(var(--overlay)/0.06)] border border-cockpit-border flex items-center justify-center">
            <Sparkles size={18} className="text-cockpit-glow" />
          </div>
          {expanded && (
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight">StudyHub</p>
              <p className="text-[10px] text-gray-500">Workspace</p>
            </div>
          )}
        </div>
      </div>

      <nav className="px-2 pb-3 flex-1 overflow-y-auto">
        <div className="space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
            const active = pathname === to;
            return (
              <Link
                key={to}
                to={to}
                className={`group flex items-center gap-3 rounded-xl px-3 py-2 transition-colors ${
                  active
                    ? 'bg-[rgb(var(--overlay)/0.06)] text-gray-200'
                    : 'text-gray-500 hover:text-gray-200 hover:bg-[rgb(var(--overlay)/0.06)]'
                } ${expanded ? '' : 'justify-center'}`}
                title={expanded ? undefined : label}
              >
                <Icon size={18} className={active ? 'text-cockpit-glow' : 'text-gray-500 group-hover:text-gray-200'} />
                {expanded && <span className="text-xs font-semibold truncate">{label}</span>}
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="p-2 space-y-2">
        <div className="relative">
          <button
            type="button"
            onClick={() => setProfileOpen(v => !v)}
            className={`w-full flex items-center gap-3 rounded-xl px-3 py-2 bg-[rgb(var(--overlay)/0.06)] hover:bg-[rgb(var(--overlay)/0.10)] transition-colors ${
              expanded ? '' : 'justify-center'
            }`}
            title="Profile"
          >
            <div className="h-8 w-8 rounded-full bg-gradient-to-br from-aviation-600/50 to-cockpit-glow/30 border border-cockpit-border flex items-center justify-center">
              <User size={16} className="text-gray-200" />
            </div>
            {expanded && (
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-gray-200 truncate">Profile</p>
                <p className="text-[10px] text-gray-500 truncate">Settings</p>
              </div>
            )}
            {expanded && <Settings size={16} className="text-gray-500" />}
          </button>

          {profileOpen && (
            <div className={`absolute bottom-12 ${expanded ? 'left-0 right-0' : 'left-0'} z-50`}>
              <div className="rounded-2xl border border-cockpit-border bg-cockpit-card/90 backdrop-blur-xl shadow-[0_18px_50px_rgba(0,0,0,0.45)] overflow-hidden">
                <Link to="/profile" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 px-3 py-2 text-xs text-gray-200 hover:bg-[rgb(var(--overlay)/0.06)]">
                  <User size={14} className="text-gray-400" />
                  <span className="font-semibold">My Profile</span>
                </Link>
                <div className="border-t border-cockpit-border" />
                <button
                  type="button"
                  onClick={() => { setTheme('dark'); setProfileOpen(false); }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs text-gray-200 hover:bg-[rgb(var(--overlay)/0.06)]"
                >
                  <Moon size={14} className={theme === 'dark' ? 'text-cockpit-glow' : 'text-gray-400'} />
                  <span className="font-semibold">Dark Mode</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setTheme('light'); setProfileOpen(false); }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs text-gray-200 hover:bg-[rgb(var(--overlay)/0.06)]"
                >
                  <Sun size={14} className={theme === 'light' ? 'text-cockpit-glow' : 'text-gray-400'} />
                  <span className="font-semibold">Light Mode</span>
                </button>
              </div>
            </div>
          )}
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

function TopHeader({ rightRailOpen, onToggleRightRail }) {
  const { pathname } = useLocation();

  return (
    <header className="hidden lg:flex items-center justify-between h-14 px-4 border-b border-cockpit-border bg-cockpit-panel/60 backdrop-blur-xl sticky top-0 z-50">
      <div className="flex items-center gap-4 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="h-8 w-8 rounded-xl bg-[rgb(var(--overlay)/0.06)] border border-cockpit-border flex items-center justify-center">
            <Sparkles size={16} className="text-cockpit-glow" />
          </div>
          <p className="text-sm font-semibold text-gray-200 truncate">StudyHub</p>
        </div>

        <nav className="flex items-center gap-1">
          {TOP_NAV_ITEMS.map(item => {
            const active = pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`px-3 py-2 text-xs font-semibold transition-colors border-b-2 ${
                  active
                    ? 'text-gray-200 border-cockpit-glow'
                    : 'text-gray-500 border-transparent hover:text-gray-200'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="flex items-center gap-2">
        <div className="hidden xl:flex items-center gap-2 px-3 py-2 rounded-xl border border-cockpit-border bg-[rgb(var(--overlay)/0.06)]">
          <Search size={14} className="text-gray-500" />
          <input
            placeholder="Search"
            className="bg-transparent outline-none text-xs text-gray-200 placeholder:text-gray-500 w-48"
          />
        </div>
        <button
          type="button"
          onClick={onToggleRightRail}
          className={`h-9 w-9 rounded-xl border border-cockpit-border flex items-center justify-center ${
            rightRailOpen ? 'bg-[rgb(var(--overlay)/0.10)] text-cockpit-glow' : 'bg-[rgb(var(--overlay)/0.06)] text-gray-300 hover:bg-[rgb(var(--overlay)/0.10)]'
          }`}
          title="Toggle panel"
        >
          <PanelRight size={16} />
        </button>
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

export default function App() {
  useTimeTracker();
  const [sidebarWidth, setSidebarWidth] = useState(SIDEBAR_MIN_WIDTH);
  const [rightRailOpen, setRightRailOpen] = useState(false);
  const [theme, setTheme] = useState('dark');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('studyhub.theme');
      if (saved === 'light' || saved === 'dark') setTheme(saved);
    } catch {}
  }, []);

  useEffect(() => {
    try { localStorage.setItem('studyhub.theme', theme); } catch {}
    const root = document.documentElement;
    root.dataset.theme = theme;
    if (theme === 'light') root.classList.add('theme-light');
    else root.classList.remove('theme-light');
  }, [theme]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('studyhub.sidebarWidth');
      if (!raw) return;
      const n = Number(raw);
      if (!Number.isFinite(n)) return;
      setSidebarWidth(Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, Math.round(n))));
    } catch {}
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('studyhub.sidebarWidth', String(sidebarWidth));
    } catch {}
  }, [sidebarWidth]);

  return (
    <div className="min-h-screen bg-cockpit-dark relative max-w-lg mx-auto lg:max-w-none lg:mx-0 lg:flex lg:h-screen lg:overflow-hidden">
      <DesktopSidebar width={sidebarWidth} setWidth={setSidebarWidth} theme={theme} setTheme={setTheme} />
      <div className="flex-1 min-w-0 lg:flex lg:h-screen">
        <main className="flex-1 min-w-0 lg:overflow-y-auto">
          <TopHeader rightRailOpen={rightRailOpen} onToggleRightRail={() => setRightRailOpen(v => !v)} />
          <ErrorBoundary>
            <AnimatedRoutes>
              <Routes>
                <Route path="/" element={<Feed />} />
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
              </Routes>
            </AnimatedRoutes>
          </ErrorBoundary>
        </main>
        <RightRail open={rightRailOpen} />
      </div>
      <BottomNav />
    </div>
  );
}
