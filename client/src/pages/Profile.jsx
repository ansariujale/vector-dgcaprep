import { useMemo, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, CartesianGrid, RadarChart,
  Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
} from 'recharts';
import ReactMarkdown from 'react-markdown';
import {
  Loader2, Clock, BookOpen, Brain, Target, Trophy, Flame,
  TrendingUp, AlertTriangle, CheckCircle2, PlayCircle, RotateCcw,
  Heart, Bookmark, Activity, ChevronDown
} from 'lucide-react';
import AircraftLoader from '../components/AircraftLoader';
import ConceptCard, { ConceptCardModal } from '../components/ConceptCard';

const API = '/api';

export default function Profile() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [savedCards, setSavedCards] = useState([]);
  const [likedCards, setLikedCards] = useState([]);
  const [activityLog, setActivityLog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('overview');
  const [expanded, setExpanded] = useState({});
  const [activeCard, setActiveCard] = useState(null);

  const savedIds = useMemo(() => new Set(savedCards.map(c => c.id)), [savedCards]);
  const likedIds = useMemo(() => new Set(likedCards.map(c => c.id)), [likedCards]);
  const modalCard = useMemo(() => {
    if (!activeCard) return null;
    return {
      ...activeCard,
      content: activeCard?.content || activeCard?.notes || '',
    };
  }, [activeCard]);

  const toggleSave = async (id) => {
    try {
      await fetch(`${API}/user/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardId: id }),
      });
      setSavedCards(prev => (prev.some(c => c.id === id) ? prev.filter(c => c.id !== id) : prev));
    } catch {}
  };

  const toggleLike = async (id) => {
    try {
      await fetch(`${API}/user/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardId: id }),
      });
      setLikedCards(prev => (prev.some(c => c.id === id) ? prev.filter(c => c.id !== id) : prev));
    } catch {}
  };

  useEffect(() => {
    Promise.all([
      fetch(`${API}/analytics/report`).then(r => r.json()).catch(() => null),
      fetch(`${API}/user/saved`).then(r => r.json()).catch(() => []),
      fetch(`${API}/user/liked`).then(r => r.json()).catch(() => []),
      fetch(`${API}/user/activity`).then(r => r.json()).catch(() => []),
    ]).then(([d, sv, lk, act]) => {
      setData(d && typeof d === 'object' ? d : null);
      setSavedCards(Array.isArray(sv) ? sv : []);
      setLikedCards(Array.isArray(lk) ? lk : []);
      setActivityLog(Array.isArray(act) ? act : []);
    }).finally(() => {
      setLoading(false);
    });
  }, []);

  if (loading) return <AircraftLoader text="Loading your flight stats..." />;
  if (!data) return <div className="text-center py-20 text-gray-500">Failed to load analytics</div>;

  const { time, topics, quiz, weakAreas, strongAreas } = data;

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'time', label: 'Time' },
    { id: 'topics', label: 'Topics' },
    { id: 'quiz', label: 'Quiz' },
    { id: 'saved', label: `Saved (${savedCards.length})` },
    { id: 'liked', label: `Liked (${likedCards.length})` },
    { id: 'activity', label: 'Activity' },
  ];

  return (
    <div className="pb-20">
      <div className="sticky top-0 z-40 bg-cockpit-dark/95 backdrop-blur-lg px-4 py-3 border-b border-cockpit-border lg:hidden">
        <h1 className="text-xl font-bold mb-3">Profile</h1>
        <div className="flex gap-1 overflow-x-auto hide-scrollbar pb-1">
          {tabs.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold ${tab === t.id ? 'bg-aviation-600' : 'bg-cockpit-panel text-gray-400'}`}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 space-y-4">
        {tab === 'overview' && <OverviewTab time={time} topics={topics} quiz={quiz} weakAreas={weakAreas} strongAreas={strongAreas} navigate={navigate} />}
        {tab === 'time' && <TimeTab time={time} />}
        {tab === 'topics' && <TopicsTab topics={topics} />}
        {tab === 'quiz' && <QuizTab quiz={quiz} />}
        {tab === 'saved' && <SavedTab cards={savedCards} onOpen={setActiveCard} navigate={navigate} />}
        {tab === 'liked' && <LikedTab cards={likedCards} onOpen={setActiveCard} navigate={navigate} />}
        {tab === 'activity' && <ActivityTab activity={activityLog} />}
      </div>

      <ConceptCardModal
        open={!!modalCard}
        card={modalCard}
        onClose={() => setActiveCard(null)}
        liked={!!(modalCard && likedIds.has(modalCard.id))}
        saved={!!(modalCard && savedIds.has(modalCard.id))}
        onLike={toggleLike}
        onSave={toggleSave}
        onQuiz={(c) => navigate(`/quiz?topic=${encodeURIComponent(c.title)}&subject=${encodeURIComponent(c.subject)}`)}
        onOpenPdf={(c) => window.open(`${API}/pdfs/${c.pdfId}/download`, '_blank', 'noopener,noreferrer')}
      />
    </div>
  );
}

// ==================== OVERVIEW TAB ====================
function OverviewTab({ time, topics, quiz, weakAreas, strongAreas, navigate }) {
  return (
    <>
      {/* Hero Stats */}
      <div className="grid grid-cols-2 gap-3">
        <StatCard icon={Clock} label="Total Study Time" value={time.totalHours > 0 ? `${time.totalHours}h` : `${time.todayMinutes}m`} sub="today" color="text-blue-400" />
        <StatCard icon={Flame} label="Study Streak" value={`${time.streak} days`} sub={`${time.totalStudyDays} total`} color="text-orange-400" />
        <StatCard icon={Target} label="Topics Done" value={`${topics.completedTopics}/${topics.totalTopics}`} sub={`${Math.round((topics.completedTopics/topics.totalTopics)*100)}%`} color="text-green-400" />
        <StatCard icon={Brain} label="Quiz Avg" value={quiz.avgScore > 0 ? `${quiz.avgScore}%` : '-'} sub={`${quiz.totalQuizzes} quizzes`} color="text-purple-400" />
      </div>

      {/* Topic Coverage Pie */}
      <div className="bg-cockpit-card rounded-2xl p-4 border border-cockpit-border">
        <h3 className="text-sm font-bold mb-3">Topic Coverage</h3>
        <div className="flex items-center gap-4">
          <div className="w-28 h-28">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={topics.coverageData} cx="50%" cy="50%" innerRadius={30} outerRadius={50} dataKey="value" strokeWidth={0}>
                  {topics.coverageData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex-1 space-y-2">
            {topics.coverageData.map(d => (
              <div key={d.name} className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: d.color }} />
                <span className="text-xs text-gray-400 flex-1">{d.name}</span>
                <span className="text-xs font-bold">{d.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Weekly Study Time */}
      <div className="bg-cockpit-card rounded-2xl p-4 border border-cockpit-border">
        <h3 className="text-sm font-bold mb-3">This Week</h3>
        <div className="h-32">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={time.last7Days}>
              <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#6b7280' }} axisLine={false} tickLine={false} />
              <YAxis hide />
              <Tooltip contentStyle={{ background: '#1f2937', border: 'none', borderRadius: 8, fontSize: 11 }}
                labelStyle={{ color: '#9ca3af' }} formatter={(v) => [`${v} min`, 'Time']} />
              <Bar dataKey="minutes" fill="#3381fc" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Weak Areas */}
      {weakAreas.length > 0 && (
        <div className="bg-cockpit-card rounded-2xl p-4 border border-red-500/20">
          <h3 className="text-sm font-bold text-red-400 mb-2 flex items-center gap-2"><AlertTriangle size={14} /> Focus Areas</h3>
          {weakAreas.map(a => (
            <div key={a.name} className="flex items-center gap-3 py-1.5">
              <span className="text-xs flex-1">{a.name} ({a.fullName})</span>
              <div className="w-16 bg-cockpit-panel rounded-full h-1.5">
                <div className="bg-red-500 h-1.5 rounded-full" style={{ width: `${a.progress}%` }} />
              </div>
              <span className="text-xs font-bold text-red-400 w-8 text-right">{a.progress}%</span>
            </div>
          ))}
        </div>
      )}

      {/* Quick Actions */}
      <div className="flex gap-2">
        <button onClick={() => navigate('/exam')} className="flex-1 py-2.5 bg-aviation-600/20 text-aviation-300 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5">
          <Target size={14} /> Exam Tracker
        </button>
        <button onClick={() => navigate('/revision')} className="flex-1 py-2.5 bg-amber-600/20 text-amber-400 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5">
          <RotateCcw size={14} /> Revision
        </button>
      </div>
      <button onClick={() => navigate('/import')} className="w-full py-2.5 bg-purple-600/20 text-purple-400 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5">
        <TrendingUp size={14} /> Import Questions & Materials
      </button>
    </>
  );
}

// ==================== TIME TAB ====================
function TimeTab({ time }) {
  return (
    <>
      <div className="grid grid-cols-3 gap-3">
        <StatCard icon={Clock} label="Total" value={`${time.totalHours}h`} color="text-blue-400" />
        <StatCard icon={Flame} label="Streak" value={`${time.streak}d`} color="text-orange-400" />
        <StatCard icon={TrendingUp} label="Days" value={time.totalStudyDays} color="text-green-400" />
      </div>

      {/* Weekly Chart */}
      <div className="bg-cockpit-card rounded-2xl p-4 border border-cockpit-border">
        <h3 className="text-sm font-bold mb-3">Weekly Study Time (minutes)</h3>
        <div className="h-40">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={time.last7Days}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#9ca3af' }} axisLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#9ca3af' }} axisLine={false} />
              <Tooltip contentStyle={{ background: '#1f2937', border: 'none', borderRadius: 8, fontSize: 11 }}
                formatter={(v) => [`${v} min`, 'Study Time']} />
              <Bar dataKey="minutes" fill="#3381fc" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Monthly Chart */}
      <div className="bg-cockpit-card rounded-2xl p-4 border border-cockpit-border">
        <h3 className="text-sm font-bold mb-3">Last 30 Days</h3>
        <div className="h-40">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={time.last30Days}>
              <XAxis dataKey="day" tick={{ fontSize: 8, fill: '#6b7280' }} axisLine={false} tickLine={false} interval={2} />
              <YAxis hide />
              <Tooltip contentStyle={{ background: '#1f2937', border: 'none', borderRadius: 8, fontSize: 11 }}
                labelFormatter={(v) => `Day ${v}`} formatter={(v) => [`${v} min`, 'Time']} />
              <Bar dataKey="minutes" fill="#8b5cf6" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Today */}
      <div className="bg-cockpit-card rounded-2xl p-4 border border-cockpit-border text-center">
        <Clock size={24} className="text-aviation-300 mx-auto mb-2" />
        <p className="text-2xl font-bold">{time.todayMinutes} min</p>
        <p className="text-xs text-gray-500">studied today</p>
      </div>
    </>
  );
}

// ==================== TOPICS TAB ====================
function TopicsTab({ topics }) {
  return (
    <>
      {/* Coverage Pie */}
      <div className="bg-cockpit-card rounded-2xl p-4 border border-cockpit-border">
        <h3 className="text-sm font-bold mb-3">Overall Coverage</h3>
        <div className="flex items-center gap-6">
          <div className="w-32 h-32">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={topics.coverageData} cx="50%" cy="50%" innerRadius={35} outerRadius={55} dataKey="value" strokeWidth={0}
                  label={({ name, value }) => value > 0 ? value : ''} labelLine={false}>
                  {topics.coverageData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-3">
            <LegendItem color="#22c55e" icon={CheckCircle2} label="Completed" value={topics.completedTopics} />
            <LegendItem color="#eab308" icon={PlayCircle} label="In Progress" value={topics.inProgressTopics} />
            <LegendItem color="#6b7280" icon={Target} label="Not Started" value={topics.notStartedTopics} />
          </div>
        </div>
      </div>

      {/* Module-wise Progress Bar Chart */}
      <div className="bg-cockpit-card rounded-2xl p-4 border border-cockpit-border">
        <h3 className="text-sm font-bold mb-3">Module Progress</h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={topics.moduleProgress} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10, fill: '#9ca3af' }}
                tickFormatter={v => `${v}%`} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: '#9ca3af' }} width={35} />
              <Tooltip contentStyle={{ background: '#1f2937', border: 'none', borderRadius: 8, fontSize: 11 }}
                formatter={(v) => [`${v}%`, 'Progress']} />
              <Bar dataKey="progress" radius={[0, 4, 4, 0]}>
                {topics.moduleProgress.map((entry, i) => (
                  <Cell key={i} fill={entry.progress >= 80 ? '#22c55e' : entry.progress >= 40 ? '#eab308' : '#6366f1'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Module Detail Cards */}
      <div className="space-y-2">
        {topics.moduleProgress.map(mod => (
          <div key={mod.name} className="bg-cockpit-card rounded-xl p-3 border border-cockpit-border">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-semibold">{mod.name} - {mod.fullName}</span>
              <span className="text-xs font-bold">{mod.progress}%</span>
            </div>
            <div className="w-full bg-cockpit-panel rounded-full h-2 mb-1.5">
              <div className={`h-2 rounded-full ${mod.progress >= 80 ? 'bg-green-500' : mod.progress >= 40 ? 'bg-yellow-500' : 'bg-aviation-500'}`}
                style={{ width: `${mod.progress}%` }} />
            </div>
            <div className="flex gap-3 text-[10px] text-gray-500">
              <span className="text-green-400">{mod.completed} done</span>
              <span className="text-yellow-400">{mod.inProgress} studying</span>
              <span>{mod.notStarted} pending</span>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

// ==================== QUIZ TAB ====================
function QuizTab({ quiz }) {
  return (
    <>
      {/* Quiz Stats */}
      <div className="grid grid-cols-2 gap-3">
        <StatCard icon={Brain} label="Quizzes" value={quiz.totalQuizzes} color="text-purple-400" />
        <StatCard icon={Trophy} label="Avg Score" value={`${quiz.avgScore}%`} color={quiz.avgScore >= 70 ? 'text-green-400' : 'text-red-400'} />
        <StatCard icon={CheckCircle2} label="Correct" value={quiz.correctAnswers} sub={`of ${quiz.totalQuestions}`} color="text-green-400" />
        <StatCard icon={Target} label="Accuracy" value={`${quiz.accuracy}%`} color="text-blue-400" />
      </div>

      {/* Score Trend */}
      {quiz.quizTrend.length > 0 && (
        <div className="bg-cockpit-card rounded-2xl p-4 border border-cockpit-border">
          <h3 className="text-sm font-bold mb-3">Score Trend</h3>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={quiz.quizTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis dataKey="date" tick={{ fontSize: 9, fill: '#9ca3af' }} axisLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#9ca3af' }} axisLine={false} tickFormatter={v => `${v}%`} />
                <Tooltip contentStyle={{ background: '#1f2937', border: 'none', borderRadius: 8, fontSize: 11 }}
                  formatter={(v) => [`${v}%`, 'Score']} />
                <Line type="monotone" dataKey="score" stroke="#00d4ff" strokeWidth={2} dot={{ r: 4, fill: '#00d4ff' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Difficulty Breakdown */}
      {quiz.difficultyData.some(d => d.total > 0) && (
        <div className="bg-cockpit-card rounded-2xl p-4 border border-cockpit-border">
          <h3 className="text-sm font-bold mb-3">Performance by Difficulty</h3>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={quiz.difficultyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis dataKey="difficulty" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#9ca3af' }} axisLine={false} tickFormatter={v => `${v}%`} />
                <Tooltip contentStyle={{ background: '#1f2937', border: 'none', borderRadius: 8, fontSize: 11 }}
                  formatter={(v) => [`${v}%`, 'Accuracy']} />
                <Bar dataKey="accuracy" radius={[4, 4, 0, 0]}>
                  {quiz.difficultyData.map((entry, i) => (
                    <Cell key={i} fill={entry.accuracy >= 70 ? '#22c55e' : entry.accuracy >= 40 ? '#eab308' : '#ef4444'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-center gap-4 mt-2">
            {quiz.difficultyData.map(d => (
              <div key={d.difficulty} className="text-center">
                <p className="text-xs font-bold">{d.accuracy}%</p>
                <p className="text-[10px] text-gray-500">{d.difficulty} ({d.correct}/{d.total})</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Subject Performance */}
      {quiz.subjectPerformance.length > 0 && (
        <div className="bg-cockpit-card rounded-2xl p-4 border border-cockpit-border">
          <h3 className="text-sm font-bold mb-3">Subject-wise Scores</h3>
          <div className="space-y-2">
            {quiz.subjectPerformance.map(s => (
              <div key={s.name} className="flex items-center gap-3">
                <span className="text-xs flex-1 truncate">{s.name}</span>
                <div className="w-24 bg-cockpit-panel rounded-full h-2">
                  <div className={`h-2 rounded-full ${s.avgScore >= 70 ? 'bg-green-500' : s.avgScore >= 50 ? 'bg-yellow-500' : 'bg-red-500'}`}
                    style={{ width: `${s.avgScore}%` }} />
                </div>
                <span className="text-xs font-bold w-10 text-right">{s.avgScore}%</span>
                <span className="text-[10px] text-gray-500 w-12 text-right">{s.quizzes} quiz</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Empty state */}
      {quiz.totalQuizzes === 0 && (
        <div className="text-center py-12">
          <Brain size={40} className="mx-auto mb-3 text-gray-700" />
          <p className="text-sm text-gray-400">No quizzes taken yet</p>
          <p className="text-xs text-gray-600 mt-1">Take quizzes to see your performance analytics here</p>
        </div>
      )}
    </>
  );
}

// ==================== SAVED TAB ====================
function SavedTab({ cards, onOpen, navigate }) {
  if (cards.length === 0) {
    return (
      <div className="text-center py-16">
        <Bookmark size={40} className="mx-auto mb-3 text-gray-700" />
        <p className="text-sm text-gray-400 font-medium">No saved cards yet</p>
        <p className="text-xs text-gray-600 mt-1">Tap the bookmark icon on cards in your feed to save them here.</p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-xs text-gray-500">{cards.length} saved cards</p>
      <div className="lg:columns-2 xl:columns-3 lg:[column-gap:16px]">
        {cards.map(card => (
          <ConceptCard
            key={card.id}
            card={{
              id: card.id,
              title: card.title,
              subject: card.subject || 'General',
              content: card.notes || card.content || '',
              type: card.source === 'external-pdf' ? 'pdf' : (card.source === 'ai' ? 'ai' : 'saved'),
              pdfId: card.pdf_id,
            }}
            onOpen={() => onOpen?.({
              id: card.id,
              title: card.title,
              subject: card.subject || 'General',
              content: card.notes || card.content || '',
              type: card.source === 'external-pdf' ? 'pdf' : (card.source === 'ai' ? 'ai' : 'saved'),
              pdfId: card.pdf_id,
            })}
            onQuiz={(c) => navigate(`/quiz?topic=${encodeURIComponent(c.title)}&subject=${encodeURIComponent(c.subject)}`)}
            onOpenPdf={(c) => window.open(`${API}/pdfs/${c.pdfId}/download`, '_blank', 'noopener,noreferrer')}
          />
        ))}
      </div>
    </div>
  );
}

// ==================== LIKED TAB ====================
function LikedTab({ cards, onOpen, navigate }) {
  if (cards.length === 0) {
    return (
      <div className="text-center py-16">
        <Heart size={40} className="mx-auto mb-3 text-gray-700" />
        <p className="text-sm text-gray-400 font-medium">No liked cards yet</p>
        <p className="text-xs text-gray-600 mt-1">Tap the heart icon on cards you find helpful.</p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-xs text-gray-500">{cards.length} liked cards</p>
      <div className="lg:columns-2 xl:columns-3 lg:[column-gap:16px]">
        {cards.map(card => (
          <ConceptCard
            key={card.id}
            card={{
              id: card.id,
              title: card.title,
              subject: card.subject || 'General',
              content: card.notes || card.content || '',
              type: card.source === 'external-pdf' ? 'pdf' : (card.source === 'ai' ? 'ai' : 'saved'),
              pdfId: card.pdf_id,
            }}
            onOpen={() => onOpen?.({
              id: card.id,
              title: card.title,
              subject: card.subject || 'General',
              content: card.notes || card.content || '',
              type: card.source === 'external-pdf' ? 'pdf' : (card.source === 'ai' ? 'ai' : 'saved'),
              pdfId: card.pdf_id,
            })}
            onQuiz={(c) => navigate(`/quiz?topic=${encodeURIComponent(c.title)}&subject=${encodeURIComponent(c.subject)}`)}
            onOpenPdf={(c) => window.open(`${API}/pdfs/${c.pdfId}/download`, '_blank', 'noopener,noreferrer')}
          />
        ))}
      </div>
    </div>
  );
}

// ==================== ACTIVITY TAB ====================
function ActivityTab({ activity }) {
  if (activity.length === 0) {
    return (
      <div className="text-center py-16">
        <Activity size={40} className="mx-auto mb-3 text-gray-700" />
        <p className="text-sm text-gray-400 font-medium">No activity yet</p>
        <p className="text-xs text-gray-600 mt-1">Like and save cards to see your activity timeline here.</p>
      </div>
    );
  }

  // Group by date
  const grouped = {};
  activity.forEach(a => {
    const date = new Date(a.date).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' });
    if (!grouped[date]) grouped[date] = [];
    grouped[date].push(a);
  });

  return (
    <div className="space-y-4">
      <p className="text-xs text-gray-500">{activity.length} activities</p>
      {Object.entries(grouped).map(([date, items]) => (
        <div key={date}>
          <p className="text-[10px] font-bold text-gray-500 uppercase mb-2">{date}</p>
          <div className="space-y-1.5">
            {items.map((a, i) => (
              <div key={i} className="flex items-center gap-3 bg-cockpit-card rounded-xl px-3 py-2.5 border border-cockpit-border">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                  a.type === 'like' ? 'bg-red-500/10' : 'bg-aviation-500/10'
                }`}>
                  {a.type === 'like'
                    ? <Heart size={14} className="text-red-400 fill-red-400" />
                    : <Bookmark size={14} className="text-aviation-300 fill-indigo-400" />
                  }
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate">
                    {a.type === 'like' ? 'Liked' : 'Saved'}{' '}
                    <span className="text-aviation-300">{a.card?.title || 'a card'}</span>
                  </p>
                  <p className="text-[10px] text-gray-500">
                    {a.card?.subject} &middot; {new Date(a.date).toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ==================== SHARED COMPONENTS ====================
function StatCard({ icon: Icon, label, value, sub, color }) {
  return (
    <div className="bg-cockpit-card rounded-xl p-3 border border-cockpit-border">
      <Icon size={16} className={`${color || 'text-aviation-300'} mb-1.5`} />
      <p className="text-lg font-bold">{value}</p>
      <p className="text-[10px] text-gray-500">{label}</p>
      {sub && <p className="text-[10px] text-gray-600">{sub}</p>}
    </div>
  );
}

function LegendItem({ color, icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-2">
      <Icon size={14} style={{ color }} />
      <span className="text-xs text-gray-400">{label}</span>
      <span className="text-xs font-bold">{value}</span>
    </div>
  );
}
