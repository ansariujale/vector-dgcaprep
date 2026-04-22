import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { ArrowLeft, Loader2, Send, CheckCircle2, XCircle, AlertTriangle, ChevronDown, Sparkles, PenLine } from 'lucide-react';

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
    } catch {
      window.vectorToast?.({ variant: 'error', title: 'Evaluate failed', message: 'Failed to evaluate.' });
    }
    setLoading(false);
  };

  const scoreColor = result?.score >= 7 ? 'text-green-400 bg-green-500/20' : result?.score >= 4 ? 'text-amber-400 bg-amber-500/20' : 'text-red-400 bg-red-500/20';

  return (
    <div className="min-h-screen pb-20 bg-cockpit-dark">
      <div className="sticky top-0 z-40 bg-cockpit-dark/95 backdrop-blur-xl px-4 py-4 border-b border-cockpit-border">
        <div className="flex items-start gap-3">
          <button onClick={() => navigate(-1)} className="text-gray-400 hover:text-white transition-colors"><ArrowLeft size={20} /></button>
          <div className="h-12 w-12 rounded-2xl bg-cockpit-card border border-cockpit-border flex items-center justify-center mt-1 shrink-0">
            <PenLine size={24} className="text-gray-200" />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="font-extrabold leading-[1.1]">Answer Practice</h1>
            <p className="mt-3 text-base text-gray-400 leading-relaxed">AI evaluates your written answers</p>
          </div>
        </div>
      </div>

      <div className="p-5 space-y-5">
        {!result ? (
          <>
            <input type="text" value={topic} onChange={e => setTopic(e.target.value)}
              placeholder="Topic (e.g., Gas Turbine Engine)"
              className="w-full px-4 py-3 bg-cockpit-panel border border-cockpit-border rounded-xl text-base outline-none" />
            <textarea value={question} onChange={e => setQuestion(e.target.value)}
              placeholder="Write or paste the question here..."
              className="w-full px-4 py-3 bg-cockpit-panel border border-cockpit-border rounded-xl text-base outline-none resize-none h-28" />
            <textarea value={answer} onChange={e => setAnswer(e.target.value)}
              placeholder="Type your answer here..."
              className="w-full px-4 py-3 bg-cockpit-panel border border-cockpit-border rounded-xl text-base outline-none resize-none min-h-[220px]" />
            <button onClick={evaluate} disabled={loading || !question.trim() || !answer.trim()}
              className="w-full py-3 bg-amber-500 text-black rounded-xl text-base font-semibold hover:bg-amber-400 transition-colors flex items-center justify-center gap-2 disabled:opacity-50">
              {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              {loading ? 'Evaluating...' : 'Evaluate My Answer'}
            </button>
          </>
        ) : (
          <>
            {/* Score */}
            <div className="bg-cockpit-card border border-cockpit-border rounded-2xl p-6 text-center">
              <div className={`w-20 h-20 rounded-full mx-auto mb-3 flex items-center justify-center text-2xl font-bold ${scoreColor}`}>
                {result.score}/{result.maxScore}
              </div>
              <p className="text-sm text-gray-300">{result.feedback}</p>
            </div>

            {/* Correct Points */}
            {result.correctPoints?.length > 0 && (
              <div className="bg-green-500/10 rounded-xl p-4">
                <h3 className="text-sm font-bold text-green-300 mb-2 flex items-center gap-1.5"><CheckCircle2 size={16} /> Correct Points</h3>
                {result.correctPoints.map((p, i) => (
                  <p key={i} className="text-sm text-gray-200 mb-1.5 flex items-start gap-2"><span className="text-green-300 shrink-0">+</span>{p}</p>
                ))}
              </div>
            )}

            {/* Missing Points */}
            {result.missingPoints?.length > 0 && (
              <div className="bg-red-500/10 rounded-xl p-4">
                <h3 className="text-sm font-bold text-red-300 mb-2 flex items-center gap-1.5"><XCircle size={16} /> Missing Points</h3>
                {result.missingPoints.map((p, i) => (
                  <p key={i} className="text-sm text-gray-200 mb-1.5 flex items-start gap-2"><span className="text-red-300 shrink-0">-</span>{p}</p>
                ))}
              </div>
            )}

            {/* Improvements */}
            {result.improvements?.length > 0 && (
              <div className="bg-amber-500/10 rounded-xl p-4">
                <h3 className="text-sm font-bold text-amber-300 mb-2 flex items-center gap-1.5"><AlertTriangle size={16} /> Improvements</h3>
                {result.improvements.map((p, i) => (
                  <p key={i} className="text-sm text-gray-200 mb-1.5 flex items-start gap-2"><Sparkles size={14} className="text-amber-300 shrink-0 mt-0.5" />{p}</p>
                ))}
              </div>
            )}

            {/* Model Answer */}
            <div className="bg-cockpit-card border border-cockpit-border rounded-xl overflow-hidden">
              <button onClick={() => setShowModel(!showModel)}
                className="w-full flex items-center justify-between p-4 text-left hover:bg-white/5 transition-colors">
                <span className="text-sm font-bold text-gray-200">Model Answer</span>
                <ChevronDown size={14} className={`text-gray-500 ${showModel ? 'rotate-180' : ''}`} />
              </button>
              {showModel && (
                <div className="px-4 pb-4 border-t border-cockpit-border pt-3 card-content">
                  <ReactMarkdown>{result.modelAnswer}</ReactMarkdown>
                </div>
              )}
            </div>

            <button onClick={() => { setResult(null); setAnswer(''); }}
              className="w-full py-2.5 bg-cockpit-card border border-cockpit-border rounded-xl text-sm font-semibold text-gray-200 hover:bg-white/10 transition-colors">Try Another</button>
          </>
        )}
      </div>
    </div>
  );
}
