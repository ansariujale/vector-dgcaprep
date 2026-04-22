import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Loader2, CheckCircle2, Circle, ChevronDown, ChevronUp, PlayCircle,
  BookOpen, Target, Trophy, ArrowLeft, Star, AlertTriangle, Lightbulb
} from 'lucide-react';
import AircraftLoader from '../components/AircraftLoader';

const API = '/api';

export default function ExamTracker() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expandedMod, setExpandedMod] = useState({});
  const [showTips, setShowTips] = useState(false);

  const fetchData = (showLoading = true) => {
    if (showLoading) setLoading(true);
    fetch(`${API}/exam/roadmap`)
      .then(r => r.json())
      .then(d => { setData(d && typeof d === 'object' ? d : null); })
      .catch(() => { setData(null); })
      .finally(() => { setLoading(false); });
  };
  useEffect(() => fetchData(true), []);

  const updateModuleStatus = async (moduleId, status) => {
    setData(prev => {
      if (!prev) return prev;
      const updated = JSON.parse(JSON.stringify(prev));
      const mod = updated.modules.find(m => m.id === moduleId);
      if (mod) {
        mod.status = status;
        if (status === 'completed') {
          mod.topics.forEach(t => { t.status = 'completed'; });
          mod.completedCount = mod.totalTopics;
          mod.inProgressCount = 0;
          mod.notStartedCount = 0;
          mod.progress = 100;
        } else if (status === 'not_started') {
          mod.topics.forEach(t => { t.status = 'not_started'; });
          mod.completedCount = 0;
          mod.inProgressCount = 0;
          mod.notStartedCount = mod.totalTopics;
          mod.progress = 0;
        }
      }
      updated.completedTopics = updated.modules.reduce((s, m) => s + m.completedCount, 0);
      updated.overallProgress = updated.totalTopics > 0 ? Math.round((updated.completedTopics / updated.totalTopics) * 100) : 0;
      updated.completedModules = updated.modules.filter(m => m.status === 'completed').length;
      return updated;
    });
    await fetch(`${API}/exam/update-module`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ moduleId, status }),
    });
    fetchData(false);
  };

  const openTopic = (topic, mod) => {
    navigate(`/topic-study?topic=${encodeURIComponent(topic.name)}&module=${encodeURIComponent(mod.name)}&source=${encodeURIComponent(topic.source)}&key=${encodeURIComponent(topic.key)}`);
  };

  if (loading) return <AircraftLoader text="Loading DGCA modules..." />;

  if (!data) return (
    <div className="flex flex-col items-center justify-center h-screen px-6 text-center">
      <AlertTriangle size={48} className="text-yellow-500 mb-4" />
      <h2 className="text-lg font-bold mb-2">Could not load exam data</h2>
      <p className="text-sm text-gray-400 mb-6">Make sure the backend server is running on port 5001.</p>
      <div className="flex gap-3">
        <button onClick={() => fetchData(true)} className="px-5 py-2.5 bg-aviation-600 rounded-xl text-sm font-semibold hover:bg-aviation-500">Retry</button>
        <button onClick={() => navigate('/app')} className="px-5 py-2.5 bg-cockpit-panel rounded-xl text-sm font-semibold hover:bg-gray-700">Go Home</button>
      </div>
    </div>
  );

  const d = data;

  return (
    <div className="min-h-screen pb-20 bg-cockpit-dark">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-cockpit-dark/95 backdrop-blur-xl px-4 py-3 border-b border-cockpit-border lg:hidden">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/app')}><ArrowLeft size={20} /></button>
          <div>
            <h1 className="text-lg font-bold">DGCA Exam Tracker</h1>
            <p className="text-xs text-gray-500">Based on Aviator-Arif Roadmap</p>
          </div>
        </div>
      </div>

      <div className="p-5">
        {/* Quick Action Buttons */}
        <div className="flex flex-wrap gap-2 mb-5">
          <button onClick={() => navigate('/study-plan')}
            className="px-4 py-2.5 bg-amber-500 text-black rounded-xl text-sm font-semibold inline-flex items-center gap-2 hover:bg-amber-400 transition-colors">
            <BookOpen size={16} /> Study Plan
          </button>
          <button onClick={() => navigate('/answer-practice')}
            className="px-4 py-2.5 bg-cockpit-card border border-cockpit-border text-gray-200 rounded-xl text-sm font-semibold inline-flex items-center gap-2 hover:bg-white/10 transition-colors">
            <Star size={16} className="text-gray-400" /> Answer Practice
          </button>
        </div>

        {/* Overall Progress */}
        <div className="bg-cockpit-card border border-cockpit-border rounded-2xl p-5 shadow-[0_10px_30px_rgba(0,0,0,0.16)]">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-gray-200">Overall Preparation</h2>
            <span className="text-2xl font-bold text-gray-200">{d.overallProgress}%</span>
          </div>
          <div className="w-full bg-white/10 rounded-full h-3 mb-3">
            <div className="bg-amber-400 h-3 rounded-full transition-all" style={{ width: `${d.overallProgress}%` }} />
          </div>
          <div className="grid grid-cols-4 gap-2 mt-3">
            <MiniStat icon={BookOpen} value={`${d.completedModules}/${d.totalModules}`} label="Modules" />
            <MiniStat icon={CheckCircle2} value={d.completedTopics} label="Done" color="text-green-400" />
            <MiniStat icon={PlayCircle} value={d.inProgressTopics || 0} label="Studying" color="text-yellow-400" />
            <MiniStat icon={Target} value={d.totalTopics - d.completedTopics - (d.inProgressTopics || 0)} label="Pending" />
          </div>
        </div>

        {/* Tips */}
        <button onClick={() => setShowTips(!showTips)}
          className="w-full mt-4 flex items-center justify-between bg-amber-500/10 rounded-xl px-4 py-3 hover:bg-amber-500/15 transition-colors">
          <span className="flex items-center gap-2 text-xs font-semibold text-amber-400">
            <Lightbulb size={14} /> Study Tips & MCQ Strategy
          </span>
          {showTips ? <ChevronUp size={14} className="text-amber-400" /> : <ChevronDown size={14} className="text-amber-400" />}
        </button>
        {showTips && (
          <div className="bg-cockpit-card border border-cockpit-border rounded-xl p-4 mt-2 space-y-3">
            <div>
              <h3 className="text-xs font-bold text-aviation-300 mb-1.5">Study Approach</h3>
              {d.studyApproach.map((tip, i) => (
                <p key={i} className="text-xs text-gray-400 flex items-start gap-2 mb-1">
                  <span className="text-aviation-400 font-bold shrink-0">{i + 1}.</span> {tip}
                </p>
              ))}
            </div>
            <div>
              <h3 className="text-xs font-bold text-amber-400 mb-1.5">MCQ Tips</h3>
              {d.mcqTips.map((tip, i) => (
                <p key={i} className="text-xs text-gray-400 flex items-start gap-2 mb-1">
                  <Star size={10} className="text-amber-500 shrink-0 mt-0.5" /> {tip}
                </p>
              ))}
            </div>
          </div>
        )}

        {/* Modules */}
        <div className="mt-4 space-y-3">
          {d.modules.map(mod => {
            const isExpanded = expandedMod[mod.id];
            const notStarted = mod.topics.filter(t => t.status === 'not_started');
            const inProgress = mod.topics.filter(t => t.status === 'in_progress');
            const completed = mod.topics.filter(t => t.status === 'completed');

            return (
              <div key={mod.id} className="bg-cockpit-card border border-cockpit-border rounded-xl overflow-hidden">
                {/* Module Header */}
                <button onClick={() => setExpandedMod(p => ({ ...p, [mod.id]: !p[mod.id] }))}
                  className="w-full flex items-center gap-3 p-4 text-left hover:bg-white/5 transition-colors">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold border ${
                    mod.status === 'completed' ? 'text-green-400 bg-green-500/10 border-green-500/20' :
                    mod.status === 'in_progress' ? 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20' :
                    'text-gray-400 bg-cockpit-panel border-cockpit-border'
                  }`}>
                    {mod.status === 'completed' ? <CheckCircle2 size={18} /> : `M${mod.number}`}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate">Module {mod.number}: {mod.name}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-gray-500">{mod.category}</span>
                      {completed.length > 0 && <span className="text-xs text-green-400">{completed.length} done</span>}
                      {inProgress.length > 0 && <span className="text-xs text-yellow-400">{inProgress.length} studying</span>}
                      {notStarted.length > 0 && <span className="text-xs text-gray-500">{notStarted.length} pending</span>}
                      <div className="flex-1 bg-cockpit-panel rounded-full h-1 max-w-[50px]">
                        <div className={`h-1 rounded-full ${mod.progress >= 80 ? 'bg-green-500' : mod.progress >= 40 ? 'bg-yellow-500' : 'bg-gray-600'}`}
                          style={{ width: `${mod.progress}%` }} />
                      </div>
                      <span className="text-xs font-bold">{mod.progress}%</span>
                    </div>
                  </div>
                  {isExpanded ? <ChevronUp size={16} className="text-gray-500" /> : <ChevronDown size={16} className="text-gray-500" />}
                </button>

                {isExpanded && (
                  <div className="px-4 pb-4 border-t border-cockpit-border pt-3">
                    {/* Core Books */}
                    <div className="mb-3">
                      <p className="text-xs font-bold text-gray-500 uppercase mb-1">Core Books</p>
                      <div className="flex flex-wrap gap-1">
                        {mod.coreBooks.map((book, i) => (
                          <span key={i} className="px-2 py-0.5 bg-white/5 text-gray-200 rounded text-xs">{book}</span>
                        ))}
                      </div>
                    </div>

                    {/* Module bulk actions */}
                    <div className="flex gap-2 mb-4">
                      {['not_started', 'in_progress', 'completed'].map(s => (
                        <button key={s} onClick={() => updateModuleStatus(mod.id, s)}
                          className={`flex-1 py-1.5 rounded-lg text-xs font-semibold ${
                            mod.status === s
                              ? s === 'completed' ? 'bg-green-600 text-white' : s === 'in_progress' ? 'bg-yellow-600 text-white' : 'bg-gray-600 text-white'
                              : 'bg-cockpit-panel text-gray-500'
                          }`}>
                          {s === 'not_started' ? 'Reset All' : s === 'in_progress' ? 'Keep As-Is' : 'Mark All Done'}
                        </button>
                      ))}
                    </div>

                    {/* ===== IN PROGRESS SECTION ===== */}
                    {inProgress.length > 0 && (
                      <div className="mb-4">
                        <div className="flex items-center gap-2 mb-2">
                          <div className="w-2 h-2 rounded-full bg-yellow-500" />
                          <p className="text-xs font-bold text-yellow-400 uppercase">In Progress ({inProgress.length})</p>
                        </div>
                        <div className="space-y-1.5 bg-yellow-500/5 rounded-lg p-2">
                          {inProgress.map(topic => (
                            <TopicRow key={topic.key} topic={topic} mod={mod} onOpen={openTopic} />
                          ))}
                        </div>
                      </div>
                    )}

                    {/* ===== NOT STARTED SECTION ===== */}
                    {notStarted.length > 0 && (
                      <div className="mb-4">
                        <div className="flex items-center gap-2 mb-2">
                          <div className="w-2 h-2 rounded-full bg-gray-500" />
                          <p className="text-xs font-bold text-gray-400 uppercase">Not Started ({notStarted.length})</p>
                        </div>
                        <div className="space-y-1.5">
                          {notStarted.map(topic => (
                            <TopicRow key={topic.key} topic={topic} mod={mod} onOpen={openTopic} />
                          ))}
                        </div>
                      </div>
                    )}

                    {/* ===== COMPLETED SECTION ===== */}
                    {completed.length > 0 && (
                      <div className="mb-3">
                        <div className="flex items-center gap-2 mb-2">
                          <div className="w-2 h-2 rounded-full bg-green-500" />
                          <p className="text-xs font-bold text-green-400 uppercase">Completed ({completed.length})</p>
                        </div>
                        <div className="space-y-1.5 bg-green-500/5 rounded-lg p-2">
                          {completed.map(topic => (
                            <TopicRow key={topic.key} topic={topic} mod={mod} onOpen={openTopic} isCompleted />
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Quiz button */}
                    <button
                      onClick={() => navigate(`/quiz?topic=${encodeURIComponent(mod.name)}&subject=${encodeURIComponent(mod.name)}`)}
                      className="w-full mt-2 py-2.5 bg-cockpit-panel border border-cockpit-border text-gray-200 rounded-xl text-sm font-semibold hover:bg-white/10 transition-colors">
                      Take Full Module Quiz
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function TopicRow({ topic, mod, onOpen, isCompleted }) {
  return (
    <div className="flex items-start gap-2.5 cursor-pointer hover:bg-white/5 rounded-lg px-2 py-1.5 transition-colors"
      onDoubleClick={() => onOpen(topic, mod)}>
      <div className="mt-0.5 shrink-0">
        {topic.status === 'completed' ? <CheckCircle2 size={16} className="text-green-500" /> :
         topic.status === 'in_progress' ? <PlayCircle size={16} className="text-yellow-500" /> :
         <Circle size={16} className="text-gray-600" />}
      </div>
      <div className="flex-1 min-w-0">
        <p className={`text-xs font-medium ${isCompleted ? 'text-gray-500 line-through' : 'text-white'}`}>
          {topic.name}
        </p>
        <div className="flex items-center gap-2 mt-0.5">
          <span className={`text-xs px-1.5 py-0.5 rounded ${
            topic.importance === 'high' ? 'bg-red-500/10 text-red-400' :
            topic.importance === 'medium' ? 'bg-yellow-500/10 text-yellow-400' :
            'bg-cockpit-panel text-gray-500'
          }`}>
            {topic.importance === 'high' ? 'Most Asked' : topic.importance === 'medium' ? 'Some Qs' : 'Few Qs'}
          </span>
          <span className="text-xs text-gray-600">{topic.source}</span>
          <span className="text-xs text-gray-500 ml-auto">double-tap to study</span>
        </div>
      </div>
      {topic.importance === 'high' && !isCompleted && (
        <AlertTriangle size={12} className="text-red-400 shrink-0 mt-1" />
      )}
    </div>
  );
}

function MiniStat({ icon: Icon, value, label, color }) {
  return (
    <div className="text-center">
      <Icon size={14} className={`${color || 'text-gray-400'} mx-auto mb-1`} />
      <p className="text-sm font-bold text-gray-200">{value}</p>
      <p className="text-xs text-gray-500">{label}</p>
    </div>
  );
}
