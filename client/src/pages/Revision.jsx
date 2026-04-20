import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { RotateCcw, ChevronDown, ChevronUp, Loader2, ArrowLeft } from 'lucide-react';

const API = '/api';

export default function Revision() {
  const navigate = useNavigate();
  const [mistakes, setMistakes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState({});
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    fetch(`${API}/quiz/mistakes`)
      .then(r => r.json())
      .then(d => { setMistakes(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const byTopic = {};
  mistakes.forEach(m => {
    if (!byTopic[m.quizTopic]) byTopic[m.quizTopic] = [];
    byTopic[m.quizTopic].push(m);
  });

  const filtered = filter === 'all' ? mistakes : mistakes.filter(m => m.quizTopic === filter);

  if (loading) return <div className="flex items-center justify-center h-screen"><Loader2 size={24} className="animate-spin text-aviation-400" /></div>;

  return (
    <div className="pb-20">
      <div className="sticky top-0 z-40 bg-cockpit-dark/95 backdrop-blur-lg px-4 py-3 border-b border-cockpit-border">
        <div className="flex items-center gap-3 mb-3">
          <button onClick={() => navigate(-1)}><ArrowLeft size={20} /></button>
          <h1 className="text-lg font-bold">Revision Mode</h1>
          <span className="text-xs text-gray-500 ml-auto">{mistakes.length} mistakes</span>
        </div>
        <div className="flex gap-2 overflow-x-auto hide-scrollbar">
          <button onClick={() => setFilter('all')}
            className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium ${filter === 'all' ? 'bg-aviation-600' : 'bg-cockpit-panel text-gray-400'}`}>
            All
          </button>
          {Object.keys(byTopic).map(t => (
            <button key={t} onClick={() => setFilter(t)}
              className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium ${filter === t ? 'bg-aviation-600' : 'bg-cockpit-panel text-gray-400'}`}>
              {t} ({byTopic[t].length})
            </button>
          ))}
        </div>
      </div>

      {mistakes.length === 0 ? (
        <div className="text-center py-20">
          <RotateCcw size={40} className="mx-auto mb-3 text-gray-700" />
          <p className="text-sm text-gray-500">No mistakes to review yet.</p>
        </div>
      ) : (
        <div className="p-4 space-y-2">
          {filtered.map((m, i) => (
            <div key={i} className="bg-cockpit-card rounded-xl border border-cockpit-border overflow-hidden">
              <button onClick={() => setExpanded(p => ({ ...p, [i]: !p[i] }))}
                className="w-full flex items-center gap-2 p-3 text-left">
                <div className="w-6 h-6 rounded-full bg-red-500/10 flex items-center justify-center shrink-0">
                  <span className="text-red-400 text-xs font-bold">!</span>
                </div>
                <p className="text-xs font-medium flex-1 line-clamp-2">{m.question}</p>
                {expanded[i] ? <ChevronUp size={14} className="text-gray-500 shrink-0" /> : <ChevronDown size={14} className="text-gray-500 shrink-0" />}
              </button>
              {expanded[i] && (
                <div className="px-3 pb-3 space-y-1">
                  {m.options.map((opt, j) => (
                    <p key={j} className={`text-xs px-2 py-1 rounded ${
                      j === m.correct ? 'bg-green-500/10 text-green-400' :
                      j === m.selected ? 'bg-red-500/10 text-red-400 line-through' : 'text-gray-500'
                    }`}>{opt}</p>
                  ))}
                  {m.explanation && (
                    <p className="text-xs text-gray-400 bg-cockpit-panel p-2 rounded mt-1">{m.explanation}</p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
