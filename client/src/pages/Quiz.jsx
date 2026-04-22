import { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Loader2, Clock, CheckCircle2, XCircle, ArrowRight, Trophy, Zap, ClipboardList, SlidersHorizontal, ChevronDown, Tag } from 'lucide-react';

const API = '/api';

function SelectMenu({ value, onChange, placeholder, options, icon: Icon = Tag, disabled = false, buttonClassName = '' }) {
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

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  return (
    <div ref={wrapRef} className="relative w-full min-w-0">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(v => !v)}
        className={`w-full min-w-0 px-3 py-2.5 bg-cockpit-panel/60 border border-cockpit-border rounded-lg text-sm outline-none flex items-center justify-between gap-2 ${
          disabled ? 'opacity-50' : ''
        } ${buttonClassName}`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <Icon size={14} className="text-gray-500 shrink-0" />
          <span className={`truncate ${selected ? 'text-gray-200' : 'text-gray-500'}`}>
            {selected ? selected.label : (placeholder || 'Select')}
          </span>
        </span>
        <ChevronDown size={16} className={`text-gray-500 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      <div className={`absolute left-0 right-0 mt-2 rounded-xl border border-cockpit-border bg-cockpit-card/95 backdrop-blur-xl overflow-hidden ${open ? 'block' : 'hidden'}`}>
        <div className="max-h-56 overflow-y-auto">
          {options.map((o, idx) => (
            <button
              key={`${o.value}-${idx}`}
              type="button"
              onClick={() => { onChange(o.value); setOpen(false); }}
              className={`w-full text-left px-3 py-2 hover:bg-[rgb(var(--overlay)/0.06)] ${
                String(o.value) === String(value) ? 'bg-[rgb(var(--overlay)/0.05)]' : ''
              }`}
            >
              <p className="text-xs font-semibold text-gray-200">{o.label}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Quiz() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [topic, setTopic] = useState(searchParams.get('topic') || '');
  const [subject, setSubject] = useState(searchParams.get('subject') || '');
  const [difficulty, setDifficulty] = useState('medium');
  const [count, setCount] = useState(10);
  const [questions, setQuestions] = useState([]);
  const [currentQ, setCurrentQ] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [quizStarted, setQuizStarted] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [timer, setTimer] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const timerRef = useRef(null);

  useEffect(() => {
    if (quizStarted && !showResult) {
      timerRef.current = setInterval(() => setTimer(t => t + 1), 1000);
      return () => clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [quizStarted, showResult]);

  // Auto-load preloaded MCQs from sessionStorage (when coming from StudyMaterials)
  useEffect(() => {
    if (searchParams.get('preloaded') === 'true') {
      try {
        const raw = sessionStorage.getItem('preloadedQuiz');
        if (raw) {
          const { mcqs, topic: t, subject: s } = JSON.parse(raw);
          if (mcqs && mcqs.length > 0) {
            setTopic(t || 'Practice Test');
            setSubject(s || '');
            setQuestions(mcqs);
            setAnswers(new Array(mcqs.length).fill(-1));
            setCurrentQ(0);
            setQuizStarted(true);
            setTimer(0);
            sessionStorage.removeItem('preloadedQuiz');
          }
        }
      } catch (e) {}
    }
  }, []);

  const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

  const startQuiz = async () => {
    if (!topic.trim()) return;
    setLoading(true);
    setError('');
    try {
      const contentParam = searchParams.get('content') || '';
      const res = await fetch(`${API}/generate/mcqs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, subject, difficulty, count, content: contentParam }),
      });
      const data = await res.json();
      if (data.mcqs?.length > 0) {
        setQuestions(data.mcqs);
        setAnswers(new Array(data.mcqs.length).fill(-1));
        setCurrentQ(0);
        setQuizStarted(true);
        setTimer(0);
        setShowResult(false);
        setResult(null);
      } else {
        setError(data.error || 'Failed to generate MCQs');
      }
    } catch (e) {
      setError('Could not connect to server');
    }
    setLoading(false);
  };

  const confirmAnswer = () => {
    if (selected === null) return;
    const newAnswers = [...answers];
    newAnswers[currentQ] = selected;
    setAnswers(newAnswers);
    setConfirmed(true);
  };

  const next = () => {
    if (currentQ < questions.length - 1) {
      setCurrentQ(currentQ + 1);
      setSelected(null);
      setConfirmed(false);
    } else {
      finishQuiz();
    }
  };

  const finishQuiz = async () => {
    clearInterval(timerRef.current);
    setShowResult(true);
    try {
      const res = await fetch(`${API}/quiz/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, subject, difficulty, questions, answers, timeTaken: timer }),
      });
      setResult(await res.json());
    } catch (e) {}
  };

  // Setup screen
  if (!quizStarted) {
    return (
      <div className="pb-20 px-4 lg:px-6 py-6">
        <div className="max-w-4xl">
          <div className="mb-5">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-2xl border border-cockpit-border bg-[rgb(var(--overlay)/0.06)] flex items-center justify-center">
                <ClipboardList size={24} className="text-cockpit-glow" />
              </div>
              <h1 className="text-lg font-semibold text-gray-200 leading-none">Quiz</h1>
            </div>
            <p className="mt-2 ml-[60px] text-base text-gray-500 leading-relaxed">Generate a practice set and track your accuracy.</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 rounded-lg border border-cockpit-border bg-cockpit-card/70 backdrop-blur-xl p-4">
              <div className="grid grid-cols-1 gap-3">
                <div>
                  <label className="text-[11px] text-gray-500 font-semibold">Topic</label>
                  <input
                    type="text"
                    value={topic}
                    onChange={e => setTopic(e.target.value)}
                    placeholder="e.g. Aerodynamics, Navigation, Meteorology"
                    className="mt-1 w-full px-3 py-2.5 bg-cockpit-panel/60 border border-cockpit-border rounded-lg text-sm outline-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-gray-500 font-semibold">Subject (optional)</label>
                  <input
                    type="text"
                    value={subject}
                    onChange={e => setSubject(e.target.value)}
                    placeholder="e.g. Module 2"
                    className="mt-1 w-full px-3 py-2.5 bg-cockpit-panel/60 border border-cockpit-border rounded-lg text-sm outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] text-gray-500 font-semibold">Difficulty</label>
                    <div className="mt-1">
                      <SelectMenu
                        value={difficulty}
                        onChange={setDifficulty}
                        placeholder="Difficulty"
                        options={[
                          { value: 'easy', label: 'Easy' },
                          { value: 'medium', label: 'Medium' },
                          { value: 'hard', label: 'Hard' },
                        ]}
                        icon={SlidersHorizontal}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] text-gray-500 font-semibold">Questions</label>
                    <div className="mt-1">
                      <SelectMenu
                        value={count}
                        onChange={(v) => setCount(Number(v))}
                        placeholder="Count"
                        options={[5, 10, 15, 20].map(n => ({ value: n, label: String(n) }))}
                        icon={ClipboardList}
                      />
                    </div>
                  </div>
                </div>

                {error && (
                  <div className="rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                    {error}
                  </div>
                )}

                <button
                  onClick={startQuiz}
                  disabled={loading || !topic.trim()}
                  className="w-full py-3 bg-aviation-600/80 hover:bg-aviation-600 rounded-lg font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {loading ? <Loader2 size={18} className="animate-spin" /> : <Zap size={18} />}
                  {loading ? 'Generating...' : 'Start'}
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-cockpit-border bg-cockpit-panel/50 backdrop-blur-xl p-4">
              <p className="text-xs font-semibold text-gray-300">How this works</p>
              <div className="mt-3 space-y-2 text-xs text-gray-500 leading-relaxed">
                <p>Use quizzes for quick checks after reading a topic.</p>
                <p>Open Profile to see your recent performance.</p>
                <p>Use Flashcards for spaced repetition.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Result screen
  if (showResult && result) {
    const pct = result.percentage;
    return (
      <div className="pb-20 px-4 lg:px-6 py-6 space-y-4">
        <div className="max-w-4xl rounded-lg border border-cockpit-border bg-cockpit-card/70 backdrop-blur-xl p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-gray-500">Result</p>
              <p className="text-lg font-semibold text-gray-200">{pct}%</p>
              <p className="text-xs text-gray-500 mt-1">{result.score}/{result.totalQuestions} correct • {fmt(result.timeTaken)}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => { setQuizStarted(false); setShowResult(false); }}
                className="px-4 py-2 rounded-lg bg-aviation-600/80 hover:bg-aviation-600 text-xs font-semibold"
              >
                New Quiz
              </button>
              <button
                onClick={() => navigate('/profile')}
                className="px-4 py-2 rounded-lg border border-cockpit-border bg-[rgb(var(--overlay)/0.06)] hover:bg-[rgb(var(--overlay)/0.10)] text-xs font-semibold text-gray-200"
              >
                Stats
              </button>
            </div>
          </div>
          <div className="mt-4 h-1.5 rounded-full bg-[rgb(var(--overlay)/0.06)] overflow-hidden">
            <div
              className="h-1.5 bg-cockpit-glow"
              style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
            />
          </div>
        </div>

        {result.details.map((d, i) => (
          <div key={i} className={`max-w-4xl bg-cockpit-card/70 backdrop-blur-xl rounded-lg p-4 border ${d.isCorrect ? 'border-green-500/30' : 'border-red-500/30'}`}>
            <div className="flex items-start gap-2 mb-2">
              {d.isCorrect ? <CheckCircle2 size={16} className="text-green-500 mt-0.5 shrink-0" /> : <XCircle size={16} className="text-red-500 mt-0.5 shrink-0" />}
              <p className="text-sm font-medium">{d.question}</p>
            </div>
            {d.options.map((opt, j) => (
              <p key={j} className={`text-xs px-2 py-1 rounded-md ml-6 mb-1 ${
                j === d.correct ? 'bg-green-500/10 text-green-400' :
                j === d.selected && !d.isCorrect ? 'bg-red-500/10 text-red-400' : 'text-gray-500'
              }`}>{opt}</p>
            ))}
            {d.explanation && (
              <p className="text-xs text-gray-400 mt-2 ml-6 bg-cockpit-panel/60 border border-cockpit-border p-3 rounded-md">{d.explanation}</p>
            )}
          </div>
        ))}
      </div>
    );
  }

  // Active quiz
  const q = questions[currentQ];
  return (
    <div className="pb-20 px-4 lg:px-6 py-6">
      <div className="max-w-4xl">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs text-gray-500">Question {currentQ + 1} of {questions.length}</span>
          <span className="flex items-center gap-1 text-xs text-gray-500"><Clock size={12} />{fmt(timer)}</span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-[rgb(var(--overlay)/0.06)] overflow-hidden mb-4">
          <div className="h-1.5 bg-cockpit-glow transition-all" style={{ width: `${((currentQ + 1) / questions.length) * 100}%` }} />
        </div>

        <div className="rounded-lg border border-cockpit-border bg-cockpit-card/70 backdrop-blur-xl p-4">
          <p className="text-sm font-semibold leading-relaxed text-gray-200">{q.question}</p>
          <div className="mt-4 space-y-2">
            {q.options.map((opt, i) => {
              let cls = 'border-cockpit-border bg-cockpit-panel/40';
              if (confirmed) {
                if (i === q.correct) cls = 'border-green-500/35 bg-green-500/10';
                else if (i === selected) cls = 'border-red-500/35 bg-red-500/10';
              } else if (i === selected) cls = 'border-cockpit-glow/40 bg-[rgb(var(--overlay)/0.06)]';
              return (
                <button
                  key={i}
                  onClick={() => !confirmed && setSelected(i)}
                  className={`w-full text-left px-4 py-3 rounded-lg border text-sm transition-colors ${cls}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {confirmed && q.explanation && (
            <div className="mt-3 rounded-md border border-cockpit-border bg-cockpit-panel/60 px-3 py-2 text-xs text-gray-400">
              {q.explanation}
            </div>
          )}

          <button
            onClick={confirmed ? next : confirmAnswer}
            disabled={selected === null && !confirmed}
            className="w-full mt-4 py-3 bg-aviation-600/80 hover:bg-aviation-600 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {confirmed ? (currentQ < questions.length - 1 ? <>Next <ArrowRight size={16} /></> : <>Finish <Trophy size={16} /></>) : 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
}
