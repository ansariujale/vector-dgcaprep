import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { Search, Sparkles, Loader2, BookOpen, FileText, Brain, ArrowRight, X, Compass } from 'lucide-react';

const API = '/api';

export default function Explore() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState('');
  const [activeTab, setActiveTab] = useState('notes');

  const generate = async (type) => {
    if (!query.trim()) return;
    setLoading(type);
    try {
      const endpoint = type === 'notes' ? 'notes' : type === 'content' ? 'content' : 'explain';
      const res = await fetch(`${API}/generate/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: query, subject, content }),
      });
      const data = await res.json();
      if (type === 'notes') { setNotes(data.notes || ''); setActiveTab('notes'); }
      else if (type === 'content') { setContent(data.content || ''); setActiveTab('content'); }
      else { setContent(data.explanation || ''); setActiveTab('content'); }
    } catch (e) {
      window.vectorToast?.({ variant: 'error', title: 'Request failed', message: 'Error connecting to server.' });
    }
    setLoading('');
  };

  const goQuiz = () => {
    navigate(`/quiz?topic=${encodeURIComponent(query)}&subject=${encodeURIComponent(subject)}&content=${encodeURIComponent((content || notes).slice(0, 2000))}`);
  };

  return (
    <div className="min-h-screen pb-20 bg-cockpit-dark">
      <div className="sticky top-0 z-40 bg-cockpit-dark/95 backdrop-blur-xl border-b border-cockpit-border">
        <div className="px-4 py-4">
          <div>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-cockpit-card border border-cockpit-border">
                <Compass size={24} className="text-gray-200" />
              </div>
              <h1 className="text-lg font-extrabold tracking-tight leading-none">Explore</h1>
            </div>
            <p className="mt-2 ml-[60px] text-base text-gray-400 leading-relaxed">Generate clean notes, deep content, and fast explanations.</p>
          </div>

          <div className="mt-4 rounded-2xl bg-cockpit-card border border-cockpit-border p-3.5 sm:p-4">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 rounded-2xl bg-cockpit-panel px-3 py-2.5 border border-cockpit-border">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-white/5 shrink-0">
                  <Search size={16} className="text-gray-400" />
                </div>
                <input
                  type="text"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && generate('notes')}
                  placeholder="Search any topic…"
                  className="flex-1 bg-transparent outline-none text-base font-semibold text-gray-200 placeholder-gray-500"
                />
                {(query || subject) && (
                  <button
                    onClick={() => { setQuery(''); setSubject(''); setNotes(''); setContent(''); setActiveTab('notes'); }}
                    className="p-2 rounded-xl bg-white/5 text-gray-500 hover:text-gray-200 hover:bg-white/10 transition-colors"
                    title="Clear"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2.5 rounded-2xl bg-cockpit-panel px-3 py-2.5 border border-cockpit-border">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-white/5 shrink-0">
                  <Sparkles size={16} className="text-gray-400" />
                </div>
                <input
                  type="text"
                  value={subject}
                  onChange={e => setSubject(e.target.value)}
                  placeholder="Subject (optional)"
                  className="flex-1 bg-transparent outline-none text-sm font-semibold text-gray-200 placeholder-gray-500"
                />
              </div>
            </div>

            <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                onClick={() => generate('notes')}
                disabled={!!loading || !query.trim()}
                className="group relative overflow-hidden rounded-2xl px-4 py-3 bg-gradient-to-r from-yellow-500/22 to-amber-500/18 disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:-translate-y-0.5 hover:shadow-[0_16px_40px_rgba(245,158,11,0.18)]"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl flex items-center justify-center bg-yellow-500/20">
                    {loading === 'notes' ? <Loader2 size={18} className="animate-spin text-yellow-600" /> : <FileText size={18} className="text-yellow-600" />}
                  </div>
                  <div className="min-w-0 text-left">
                    <p className="text-sm font-extrabold tracking-tight text-white">Quick Notes</p>
                    <p className="text-xs opacity-80 text-white">Fast bullets + key points</p>
                  </div>
                  <ArrowRight size={16} className="ml-auto opacity-70 group-hover:opacity-100 transition-opacity text-white" />
                </div>
              </button>

              <button
                onClick={() => generate('content')}
                disabled={!!loading || !query.trim()}
                className="group relative overflow-hidden rounded-2xl px-4 py-3 bg-gradient-to-r from-rose-500/22 to-red-500/16 disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:-translate-y-0.5 hover:shadow-[0_16px_40px_rgba(244,63,94,0.18)]"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl flex items-center justify-center bg-rose-500/20">
                    {loading === 'content' ? <Loader2 size={18} className="animate-spin text-rose-600" /> : <BookOpen size={18} className="text-rose-600" />}
                  </div>
                  <div className="min-w-0 text-left">
                    <p className="text-sm font-extrabold tracking-tight text-white">Full Content</p>
                    <p className="text-xs opacity-80 text-white">Detailed, structured notes</p>
                  </div>
                  <ArrowRight size={16} className="ml-auto opacity-70 group-hover:opacity-100 transition-opacity text-white" />
                </div>
              </button>

              <button
                onClick={() => generate('explain')}
                disabled={!!loading || !query.trim()}
                className="group relative overflow-hidden rounded-2xl px-4 py-3 bg-gradient-to-r from-emerald-500/20 to-lime-500/14 disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:-translate-y-0.5 hover:shadow-[0_16px_40px_rgba(16,185,129,0.18)]"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl flex items-center justify-center bg-emerald-500/20">
                    {loading === 'explain' ? <Loader2 size={18} className="animate-spin text-emerald-600" /> : <Brain size={18} className="text-emerald-600" />}
                  </div>
                  <div className="min-w-0 text-left">
                    <p className="text-sm font-extrabold tracking-tight text-white">Explain</p>
                    <p className="text-xs opacity-80 text-white">Simple, crisp reasoning</p>
                  </div>
                  <ArrowRight size={16} className="ml-auto opacity-70 group-hover:opacity-100 transition-opacity text-white" />
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Results */}
      <div className="p-5">
        {(content || notes) ? (
          <div className="rounded-2xl bg-cockpit-card border border-cockpit-border overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-cockpit-border">
              <div className="min-w-0">
                <p className="text-sm font-extrabold truncate">{query || 'Results'}</p>
                <p className="text-xs text-gray-400 truncate">{subject ? `Subject: ${subject}` : ' '}</p>
              </div>
              <div className="flex items-center gap-2 bg-cockpit-panel border border-cockpit-border rounded-xl p-1">
                {notes && (
                  <button
                    onClick={() => setActiveTab('notes')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors ${activeTab === 'notes' ? 'bg-white/10 text-white' : 'text-gray-500 hover:text-gray-200'}`}
                  >
                    Notes
                  </button>
                )}
                {content && (
                  <button
                    onClick={() => setActiveTab('content')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors ${activeTab === 'content' ? 'bg-white/10 text-white' : 'text-gray-500 hover:text-gray-200'}`}
                  >
                    Content
                  </button>
                )}
              </div>
            </div>

            <div className="p-4 card-content max-h-[62vh] overflow-y-auto">
              <ReactMarkdown>{activeTab === 'notes' ? notes : content}</ReactMarkdown>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 p-3 border-t border-cockpit-border">
              <button onClick={goQuiz}
                className="flex-1 rounded-xl py-2.5 text-sm font-semibold bg-amber-500 text-black hover:bg-amber-400 transition-colors">
                Take Quiz on This
              </button>
              <button onClick={async () => {
                try {
                  const res = await fetch(`${API}/content`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ title: query, subject, content, notes }),
                  });
                  if (!res.ok) {
                    const data = await res.json().catch(() => null);
                    window.vectorToast?.({ variant: 'error', title: 'Save failed', message: data?.error || 'Failed to save.' });
                    return;
                  }
                  window.vectorToast?.({ variant: 'success', title: 'Saved', message: 'Saved to Library.' });
                } catch {
                  window.vectorToast?.({ variant: 'error', title: 'Save failed', message: 'Failed to save.' });
                }
              }}
                className="flex-1 rounded-xl py-2.5 text-sm font-semibold bg-cockpit-panel text-gray-200 hover:bg-white/10 transition-colors">
                Save to Library
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-cockpit-card border border-cockpit-border p-8">
            <div className="max-w-xl mx-auto text-center">
              <div className="w-16 h-16 rounded-3xl bg-cockpit-panel border border-cockpit-border mx-auto flex items-center justify-center">
                <Search size={28} className="text-gray-400" />
              </div>
              <h2 className="mt-4 text-base font-extrabold">Start with a topic</h2>
              <p className="mt-1 text-sm text-gray-400">Type anything above and pick an action. Notes are fastest, content is deeper, explain keeps it simple.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
