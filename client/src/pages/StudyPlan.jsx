import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, Calendar, BookOpen, Brain, RotateCcw, Trash2, Target, ChevronDown } from 'lucide-react';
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
      if (data.error) {
        window.vectorToast?.({ variant: 'error', title: 'Generate failed', message: data.error });
      } else {
        setPlan(data);
        window.vectorToast?.({ variant: 'success', title: 'Plan generated', message: 'Your study plan is ready.' });
      }
    } catch {
      window.vectorToast?.({ variant: 'error', title: 'Generate failed', message: 'Failed to generate plan.' });
    }
    setGenerating(false);
  };

  const deletePlan = async () => {
    await fetch(`${API}/study-plan`, { method: 'DELETE' });
    setPlan(null);
  };

  if (loading) return <AircraftLoader text="Loading your flight plan..." />;

  return (
    <div className="min-h-screen pb-20 bg-cockpit-dark">
      <div className="sticky top-0 z-40 bg-cockpit-dark/95 backdrop-blur-xl px-4 py-4 border-b border-cockpit-border">
        <div className="flex items-start gap-3">
          <button onClick={() => navigate(-1)} className="text-gray-400 hover:text-white transition-colors"><ArrowLeft size={20} /></button>
          <div className="h-12 w-12 rounded-2xl bg-cockpit-card border border-cockpit-border flex items-center justify-center mt-1 shrink-0">
            <Calendar size={24} className="text-gray-200" />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="font-extrabold leading-[1.1]">Study Plan</h1>
            <p className="mt-3 text-base text-gray-400 leading-relaxed">AI-powered day-by-day schedule</p>
          </div>
          {plan && (
            <button onClick={deletePlan} className="p-2 text-gray-400 hover:text-red-400 transition-colors" title="Delete plan">
              <Trash2 size={18} />
            </button>
          )}
        </div>
      </div>

      <div className="p-5 space-y-5">
        {!plan ? (
          /* Setup */
          <div className="space-y-4">
            <div className="bg-cockpit-card border border-cockpit-border rounded-2xl p-5 text-center">
              <Target size={40} className="mx-auto mb-3 text-gray-200" />
              <h2 className="text-sm font-bold mb-1 text-gray-200">Create Your Study Plan</h2>
              <p className="text-sm text-gray-400 mb-4">AI will create a personalized day-by-day plan based on your exam date and current progress</p>
            </div>
            <div className="bg-cockpit-card border border-cockpit-border rounded-xl p-4 space-y-3">
              <label className="text-sm text-gray-300">Exam Date</label>
              <input type="date" value={examDate} onChange={e => setExamDate(e.target.value)}
                className="w-full px-4 py-3 bg-cockpit-panel border border-cockpit-border rounded-lg text-base outline-none" />
              <label className="text-sm text-gray-300">Daily Study Hours: {hours}h</label>
              <input type="range" min="1" max="8" value={hours} onChange={e => setHours(Number(e.target.value))}
                className="w-full accent-amber-400" />
              <div className="flex justify-between text-xs text-gray-500"><span>1h</span><span>4h</span><span>8h</span></div>
              <button onClick={generate} disabled={generating || !examDate}
                className="w-full py-3 bg-amber-500 text-black rounded-xl text-base font-semibold hover:bg-amber-400 transition-colors flex items-center justify-center gap-2 disabled:opacity-50">
                {generating ? <Loader2 size={16} className="animate-spin" /> : <Calendar size={16} />}
                {generating ? 'Generating Plan...' : 'Generate My Plan'}
              </button>
            </div>
          </div>
        ) : (
          /* Plan View */
          <>
            {plan.advice && (
              <div className="bg-cockpit-card border border-cockpit-border rounded-xl p-4">
                <p className="text-sm text-gray-300 leading-relaxed">{plan.advice}</p>
              </div>
            )}
            <p className="text-sm text-gray-400">{plan.totalWeeks} weeks planned &middot; {plan.examDate && `Exam: ${new Date(plan.examDate).toLocaleDateString()}`}</p>

            {(plan.plan || []).map(week => (
              <div key={week.week} className="bg-cockpit-card border border-cockpit-border rounded-xl overflow-hidden">
                <button onClick={() => setExpandedWeek(p => ({ ...p, [week.week]: !p[week.week] }))}
                  className="w-full flex items-center justify-between p-4 text-left hover:bg-white/5 transition-colors">
                  <div>
                    <p className="text-sm font-bold">Week {week.week}</p>
                    <p className="text-sm text-gray-400 mt-1">{week.focus}</p>
                  </div>
                  <ChevronDown size={16} className={`text-gray-500 transition-transform ${expandedWeek[week.week] ? 'rotate-180' : ''}`} />
                </button>

                {expandedWeek[week.week] && (
                  <div className="px-4 pb-4 space-y-3 border-t border-cockpit-border pt-3">
                    {(week.days || []).map(day => (
                      <div key={day.day} className="space-y-1.5">
                        <p className="text-xs font-bold text-gray-500 uppercase">Day {day.day}{day.date ? ` - ${day.date}` : ''}</p>
                        {(day.tasks || []).map((task, ti) => {
                          const Icon = typeIcons[task.type] || BookOpen;
                          return (
                            <button key={ti}
                              onClick={() => navigate(`/topic-study?topic=${encodeURIComponent(task.topic)}&module=${encodeURIComponent(task.module || '')}`)}
                              className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-left ${typeColors[task.type] || typeColors.learn}`}>
                              <Icon size={16} className="shrink-0" />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium truncate">{task.topic}</p>
                                <p className="text-xs opacity-80 mt-0.5">{task.module} &middot; {task.duration}min</p>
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
