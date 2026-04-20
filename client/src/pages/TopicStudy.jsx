import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import {
  ArrowLeft, BookOpen, FileText, Brain, Loader2, ChevronDown,
  CheckCircle2, XCircle, ArrowRight, Trophy, Clock
} from 'lucide-react';

const API = '/api';

export default function TopicStudy() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const topic = searchParams.get('topic') || '';
  const module = searchParams.get('module') || '';
  const source = searchParams.get('source') || '';

  const [tab, setTab] = useState('learn');
  const [content, setContent] = useState('');
  const [mcqs, setMcqs] = useState([]);
  const [loading, setLoading] = useState(true);

  // Quiz state
  const [quizStarted, setQuizStarted] = useState(false);
  const [currentQ, setCurrentQ] = useState(0);
  const [selected, setSelected] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const [answers, setAnswers] = useState([]);
  const [showResult, setShowResult] = useState(false);
  const [score, setScore] = useState(0);

  const topicKey = searchParams.get('key') || '';

  // Mark topic as "in_progress" when page opens
  useEffect(() => {
    if (topicKey) {
      fetch(`${API}/exam/topic-status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topicKey, status: 'in_progress' }),
      }).catch(() => {});
    }
  }, [topicKey]);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetch(`${API}/generate/content`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, subject: module }),
      }).then(r => r.json()).catch(() => ({ content: '' })),
      fetch(`${API}/generate/mcqs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, subject: module, difficulty: 'all', count: 10 }),
      }).then(r => r.json()).catch(() => ({ mcqs: [] })),
    ]).then(([contentData, mcqData]) => {
      setContent(contentData.content || `No study material found for "${topic}". Try adding content from the Feed or uploading PDFs.`);
      setMcqs(mcqData.mcqs || []);
      setLoading(false);
    });
  }, [topic, module]);

  // Quiz functions
  const startQuiz = () => {
    if (mcqs.length === 0) return;
    setQuizStarted(true);
    setCurrentQ(0);
    setSelected(null);
    setConfirmed(false);
    setAnswers(new Array(mcqs.length).fill(-1));
    setShowResult(false);
    setScore(0);
  };

  const confirmAnswer = () => {
    if (selected === null) return;
    const newAnswers = [...answers];
    newAnswers[currentQ] = selected;
    setAnswers(newAnswers);
    setConfirmed(true);
    if (selected === mcqs[currentQ].correct) setScore(s => s + 1);
  };

  const next = () => {
    if (currentQ < mcqs.length - 1) {
      setCurrentQ(currentQ + 1);
      setSelected(null);
      setConfirmed(false);
    } else {
      setShowResult(true);
      // Calculate final score including last answer
      const finalScore = score + (selected === mcqs[currentQ]?.correct ? 0 : 0); // score already updated in confirmAnswer
      const percentage = Math.round((score / mcqs.length) * 100);
      // Auto-mark topic as completed if quiz passed (>=60%)
      if (topicKey && percentage >= 60) {
        fetch(`${API}/exam/topic-status`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ topicKey, status: 'completed' }),
        }).catch(() => {});
      }
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-screen gap-3">
        <Loader2 size={32} className="animate-spin text-aviation-400" />
        <p className="text-sm text-gray-400">Loading study material for "{topic}"...</p>
      </div>
    );
  }

  return (
    <div className="pb-20">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-cockpit-dark/95 backdrop-blur-lg px-4 py-3 border-b border-cockpit-border">
        <div className="flex items-center gap-3 mb-3">
          <button onClick={() => navigate(-1)}><ArrowLeft size={20} /></button>
          <div className="flex-1 min-w-0">
            <h1 className="text-sm font-bold truncate">{topic}</h1>
            <p className="text-xs text-gray-500">{module} {source ? `- ${source}` : ''}</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2">
          <button onClick={() => { setTab('learn'); setQuizStarted(false); }}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold ${tab === 'learn' ? 'bg-aviation-600' : 'bg-cockpit-panel text-gray-400'}`}>
            <BookOpen size={14} /> Learn
          </button>
          <button onClick={() => { setTab('quiz'); }}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold ${tab === 'quiz' ? 'bg-emerald-600' : 'bg-cockpit-panel text-gray-400'}`}>
            <Brain size={14} /> Quiz ({mcqs.length})
          </button>
        </div>
      </div>

      <div className="p-4">
        {tab === 'learn' ? (
          /* ===== LEARN TAB ===== */
          <div className="bg-cockpit-card rounded-2xl border border-cockpit-border p-5">
            <div className="card-content">
              <ReactMarkdown>{content}</ReactMarkdown>
            </div>
          </div>
        ) : !quizStarted ? (
          /* ===== QUIZ START ===== */
          <div className="text-center py-12">
            <Brain size={48} className="mx-auto mb-4 text-emerald-500" />
            <h2 className="text-lg font-bold mb-2">Test Your Knowledge</h2>
            <p className="text-sm text-gray-400 mb-1">{topic}</p>
            <p className="text-xs text-gray-500 mb-6">{mcqs.length} questions available</p>
            {mcqs.length > 0 ? (
              <button onClick={startQuiz}
                className="px-8 py-3 bg-emerald-600 rounded-xl font-semibold text-sm hover:bg-emerald-500">
                Start Quiz
              </button>
            ) : (
              <p className="text-sm text-gray-500">No MCQs available for this topic yet.</p>
            )}
          </div>
        ) : showResult ? (
          /* ===== QUIZ RESULT ===== */
          <div className="space-y-4">
            <div className="bg-cockpit-card rounded-2xl p-6 text-center border border-cockpit-border">
              <div className={`w-20 h-20 rounded-full mx-auto mb-3 flex items-center justify-center text-2xl font-bold ${
                score / mcqs.length >= 0.7 ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
              }`}>
                {Math.round((score / mcqs.length) * 100)}%
              </div>
              <p className="text-gray-400 text-sm">{score}/{mcqs.length} correct</p>
              <div className="flex gap-2 mt-4">
                <button onClick={startQuiz} className="flex-1 py-2.5 bg-emerald-600 rounded-xl text-sm font-semibold">Retry</button>
                <button onClick={() => { setTab('learn'); setQuizStarted(false); }} className="flex-1 py-2.5 bg-cockpit-panel rounded-xl text-sm font-semibold">Review Material</button>
              </div>
            </div>

            {/* Answer review */}
            {mcqs.map((q, i) => {
              const isCorrect = answers[i] === q.correct;
              return (
                <div key={i} className={`bg-cockpit-card rounded-xl p-3 border-l-2 ${isCorrect ? 'border-green-500' : 'border-red-500'}`}>
                  <div className="flex items-start gap-2 mb-2">
                    {isCorrect ? <CheckCircle2 size={14} className="text-green-500 mt-0.5 shrink-0" /> : <XCircle size={14} className="text-red-500 mt-0.5 shrink-0" />}
                    <p className="text-xs font-medium">{q.question}</p>
                  </div>
                  {q.options.map((opt, j) => (
                    <p key={j} className={`text-[10px] px-2 py-1 rounded ml-5 mb-0.5 ${
                      j === q.correct ? 'bg-green-500/10 text-green-400' :
                      j === answers[i] && !isCorrect ? 'bg-red-500/10 text-red-400' : 'text-gray-500'
                    }`}>{opt}</p>
                  ))}
                  {q.explanation && <p className="text-[10px] text-gray-400 bg-cockpit-panel p-2 rounded mt-1.5 ml-5">{q.explanation}</p>}
                </div>
              );
            })}
          </div>
        ) : (
          /* ===== ACTIVE QUIZ ===== */
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs text-gray-500">Q{currentQ + 1}/{mcqs.length}</span>
              <div className="flex-1 mx-3 bg-cockpit-panel rounded-full h-1">
                <div className="bg-emerald-500 h-1 rounded-full transition-all" style={{ width: `${((currentQ + 1) / mcqs.length) * 100}%` }} />
              </div>
            </div>

            <div className="bg-cockpit-card rounded-xl p-4 border border-cockpit-border">
              <p className="text-sm font-medium mb-4">{mcqs[currentQ].question}</p>
              <div className="space-y-2">
                {mcqs[currentQ].options.map((opt, i) => {
                  let cls = 'border-cockpit-border bg-cockpit-panel/50';
                  if (confirmed) {
                    if (i === mcqs[currentQ].correct) cls = 'border-green-500 bg-green-500/10';
                    else if (i === selected) cls = 'border-red-500 bg-red-500/10';
                  } else if (i === selected) cls = 'border-aviation-500 bg-aviation-500/10';
                  return (
                    <button key={i} onClick={() => !confirmed && setSelected(i)}
                      className={`w-full text-left px-4 py-2.5 rounded-xl border text-xs transition-all ${cls}`}>
                      {opt}
                    </button>
                  );
                })}
              </div>

              {confirmed && mcqs[currentQ].explanation && (
                <p className="text-[10px] text-gray-400 mt-3 bg-cockpit-panel p-3 rounded-xl">{mcqs[currentQ].explanation}</p>
              )}

              <button onClick={confirmed ? next : confirmAnswer} disabled={selected === null && !confirmed}
                className="w-full mt-4 py-2.5 bg-emerald-600 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 disabled:opacity-50">
                {confirmed ? (currentQ < mcqs.length - 1 ? <>Next <ArrowRight size={14} /></> : <>Finish <Trophy size={14} /></>) : 'Confirm'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
