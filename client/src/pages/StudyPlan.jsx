import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, Calendar, Clock, BookOpen, Brain, RotateCcw, Trash2, Target, ChevronDown } from 'lucide-react';
import AircraftLoader from '../components/AircraftLoader';

const API = '/api';
const typeColors = { learn: 'bg-aviation-600/20 text-aviation-300', quiz: 'bg-green-600/20 text-green-400', revise: 'bg-amber-600/20 text-amber-400' };
const typeIcons = { learn: BookOpen, quiz: Brain, revise: RotateCcw };

export default function StudyPlan() {
  const navigate = useNavigate();
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [examDate, setExamDate] = useState('');
  const [hours, setHours] = useState(4);
  const [expandedWeek, setExpandedWeek] = useState({});

  useEffect(() => {
    fetch(`${API}/study-plan`).then(r => r.json()).then(d => { setPlan(d); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  const generate = async () => {
    if (!examDate) return;
    setGenerating(true);
    try {
      const res = await fetch(`${API}/study-plan/generate`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ examDate, hoursPerDay: hours }),
      });
      const data = await res.json();
      if (data.error) { alert(data.error); } else { setPlan(data); }
    } catch { alert('Failed to generate plan'); }
    setGenerating(false);
  };

  const deletePlan = async () => {
    await fetch(`${API}/study-plan`, { method: 'DELETE' });
    setPlan(null);
  };

  if (loading) return <AircraftLoader text="Loading your flight plan..." />;

  return (
    <div className="pb-20">
      <div className="sticky top-0 z-40 bg-cockpit-dark/95 backdrop-blur-lg px-4 py-3 border-b border-cockpit-border">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)}><ArrowLeft size={20} /></button>
          <div>
            <h1 className="text-lg font-bold flex items-center gap-2"><Calendar size={18} className="text-cockpit-glow" /> Study Plan</h1>
            <p className="text-[10px] text-gray-500">AI-powered day-by-day schedule</p>
          </div>
          {plan && <button onClick={deletePlan} className="ml-auto p-2 text-gray-400 hover:text-red-400"><Trash2 size={16} /></button>}
        </div>
      </div>

      <div className="p-4 space-y-4">
        {!plan ? (
          /* Setup */
          <div className="space-y-4">
            <div className="bg-cockpit-card rounded-2xl border border-cockpit-border p-5 text-center">
              <Target size={40} className="mx-auto mb-3 text-cockpit-glow" />
              <h2 className="text-sm font-bold mb-1">Create Your Study Plan</h2>
              <p className="text-xs text-gray-500 mb-4">AI will create a personalized day-by-day plan based on your exam date and current progress</p>
            </div>
            <div className="bg-cockpit-card rounded-xl border border-cockpit-border p-4 space-y-3">
              <label className="text-xs text-gray-400">Exam Date</label>
              <input type="date" value={examDate} onChange={e => setExamDate(e.target.value)}
                className="w-full px-3 py-2.5 bg-cockpit-panel border border-gray-700 rounded-lg text-sm outline-none" />
              <label className="text-xs text-gray-400">Daily Study Hours: {hours}h</label>
              <input type="range" min="1" max="8" value={hours} onChange={e => setHours(Number(e.target.value))}
                className="w-full accent-aviation-500" />
              <div className="flex justify-between text-[10px] text-gray-600"><span>1h</span><span>4h</span><span>8h</span></div>
              <button onClick={generate} disabled={generating || !examDate}
                className="w-full py-3 bg-aviation-600 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50">
                {generating ? <Loader2 size={16} className="animate-spin" /> : <Calendar size={16} />}
                {generating ? 'Generating Plan...' : 'Generate My Plan'}
              </button>
            </div>
          </div>
        ) : (
          /* Plan View */
          <>
            {plan.advice && (
              <div className="bg-cockpit-card rounded-xl border border-cockpit-border p-4">
                <p className="text-xs text-gray-300 leading-relaxed">{plan.advice}</p>
              </div>
            )}
            <p className="text-xs text-gray-500">{plan.totalWeeks} weeks planned &middot; {plan.examDate && `Exam: ${new Date(plan.examDate).toLocaleDateString()}`}</p>

            {(plan.plan || []).map(week => (
              <div key={week.week} className="bg-cockpit-card rounded-xl border border-cockpit-border overflow-hidden">
                <button onClick={() => setExpandedWeek(p => ({ ...p, [week.week]: !p[week.week] }))}
                  className="w-full flex items-center justify-between p-4 text-left">
                  <div>
                    <p className="text-sm font-bold">Week {week.week}</p>
                    <p className="text-[10px] text-gray-500">{week.focus}</p>
                  </div>
                  <ChevronDown size={16} className={`text-gray-500 transition-transform ${expandedWeek[week.week] ? 'rotate-180' : ''}`} />
                </button>

                {expandedWeek[week.week] && (
                  <div className="px-4 pb-4 space-y-2 border-t border-cockpit-border pt-3">
                    {(week.days || []).map(day => (
                      <div key={day.day} className="space-y-1.5">
                        <p className="text-[10px] font-bold text-gray-500 uppercase">Day {day.day}{day.date ? ` - ${day.date}` : ''}</p>
                        {(day.tasks || []).map((task, ti) => {
                          const Icon = typeIcons[task.type] || BookOpen;
                          return (
                            <button key={ti}
                              onClick={() => navigate(`/topic-study?topic=${encodeURIComponent(task.topic)}&module=${encodeURIComponent(task.module || '')}`)}
                              className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left ${typeColors[task.type] || typeColors.learn}`}>
                              <Icon size={14} className="shrink-0" />
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-medium truncate">{task.topic}</p>
                                <p className="text-[10px] opacity-70">{task.module} &middot; {task.duration}min</p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
