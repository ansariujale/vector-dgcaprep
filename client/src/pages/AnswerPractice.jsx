import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { ArrowLeft, Loader2, Send, CheckCircle2, XCircle, AlertTriangle, ChevronDown, Sparkles } from 'lucide-react';

const API = '/api';

export default function AnswerPractice() {
  const navigate = useNavigate();
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [showModel, setShowModel] = useState(false);

  const evaluate = async () => {
    if (!question.trim() || !answer.trim()) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch(`${API}/generate/evaluate-answer`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, answer, topic }),
      });
      setResult(await res.json());
    } catch { alert('Failed to evaluate'); }
    setLoading(false);
  };

  const scoreColor = result?.score >= 7 ? 'text-green-400 bg-green-500/20' : result?.score >= 4 ? 'text-amber-400 bg-amber-500/20' : 'text-red-400 bg-red-500/20';

  return (
    <div className="pb-20">
      <div className="sticky top-0 z-40 bg-cockpit-dark/95 backdrop-blur-lg px-4 py-3 border-b border-cockpit-border">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)}><ArrowLeft size={20} /></button>
          <div>
            <h1 className="text-lg font-bold">Answer Practice</h1>
            <p className="text-[10px] text-gray-500">AI evaluates your written answers</p>
          </div>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {!result ? (
          <>
            <input type="text" value={topic} onChange={e => setTopic(e.target.value)}
              placeholder="Topic (e.g., Gas Turbine Engine)"
              className="w-full px-3 py-2.5 bg-cockpit-card border border-cockpit-border rounded-xl text-sm outline-none" />
            <textarea value={question} onChange={e => setQuestion(e.target.value)}
              placeholder="Write or paste the question here..."
              className="w-full px-3 py-2.5 bg-cockpit-card border border-cockpit-border rounded-xl text-sm outline-none resize-none h-24" />
            <textarea value={answer} onChange={e => setAnswer(e.target.value)}
              placeholder="Type your answer here..."
              className="w-full px-3 py-2.5 bg-cockpit-card border border-cockpit-border rounded-xl text-sm outline-none resize-none h-40" />
            <button onClick={evaluate} disabled={loading || !question.trim() || !answer.trim()}
              className="w-full py-3 bg-aviation-600 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50">
              {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              {loading ? 'Evaluating...' : 'Evaluate My Answer'}
            </button>
          </>
        ) : (
          <>
            {/* Score */}
            <div className="bg-cockpit-card rounded-2xl border border-cockpit-border p-6 text-center">
              <div className={`w-20 h-20 rounded-full mx-auto mb-3 flex items-center justify-center text-2xl font-bold ${scoreColor}`}>
                {result.score}/{result.maxScore}
              </div>
              <p className="text-xs text-gray-400">{result.feedback}</p>
            </div>

            {/* Correct Points */}
            {result.correctPoints?.length > 0 && (
              <div className="bg-green-500/5 rounded-xl border border-green-500/20 p-4">
                <h3 className="text-xs font-bold text-green-400 mb-2 flex items-center gap-1.5"><CheckCircle2 size={14} /> Correct Points</h3>
                {result.correctPoints.map((p, i) => (
                  <p key={i} className="text-xs text-gray-300 mb-1 flex items-start gap-2"><span className="text-green-500 shrink-0">+</span>{p}</p>
                ))}
              </div>
            )}

            {/* Missing Points */}
            {result.missingPoints?.length > 0 && (
              <div className="bg-red-500/5 rounded-xl border border-red-500/20 p-4">
                <h3 className="text-xs font-bold text-red-400 mb-2 flex items-center gap-1.5"><XCircle size={14} /> Missing Points</h3>
                {result.missingPoints.map((p, i) => (
                  <p key={i} className="text-xs text-gray-300 mb-1 flex items-start gap-2"><span className="text-red-500 shrink-0">-</span>{p}</p>
                ))}
              </div>
            )}

            {/* Improvements */}
            {result.improvements?.length > 0 && (
              <div className="bg-amber-500/5 rounded-xl border border-amber-500/20 p-4">
                <h3 className="text-xs font-bold text-amber-400 mb-2 flex items-center gap-1.5"><AlertTriangle size={14} /> Improvements</h3>
                {result.improvements.map((p, i) => (
                  <p key={i} className="text-xs text-gray-300 mb-1 flex items-start gap-2"><Sparkles size={10} className="text-amber-500 shrink-0 mt-0.5" />{p}</p>
                ))}
              </div>
            )}

            {/* Model Answer */}
            <div className="bg-cockpit-card rounded-xl border border-cockpit-border overflow-hidden">
              <button onClick={() => setShowModel(!showModel)}
                className="w-full flex items-center justify-between p-4 text-left">
                <span className="text-xs font-bold text-aviation-300">Model Answer</span>
                <ChevronDown size={14} className={`text-gray-500 ${showModel ? 'rotate-180' : ''}`} />
              </button>
              {showModel && (
                <div className="px-4 pb-4 card-content">
                  <ReactMarkdown>{result.modelAnswer}</ReactMarkdown>
                </div>
              )}
            </div>

            <button onClick={() => { setResult(null); setAnswer(''); }}
              className="w-full py-2.5 bg-cockpit-panel rounded-xl text-xs font-semibold">Try Another</button>
          </>
        )}
      </div>
    </div>
  );
}
