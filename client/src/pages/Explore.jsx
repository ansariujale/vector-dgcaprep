import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { Search, Sparkles, Loader2, BookOpen, FileText, Brain } from 'lucide-react';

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
      alert('Error connecting to server');
    }
    setLoading('');
  };

  const goQuiz = () => {
    navigate(`/quiz?topic=${encodeURIComponent(query)}&subject=${encodeURIComponent(subject)}&content=${encodeURIComponent((content || notes).slice(0, 2000))}`);
  };

  return (
    <div className="pb-20">
      {/* Search Header */}
      <div className="sticky top-0 z-40 bg-cockpit-dark/95 backdrop-blur-lg px-4 py-3 border-b border-cockpit-border">
        <div className="relative">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && generate('notes')}
            placeholder="Search any topic..."
            className="w-full pl-10 pr-4 py-3 bg-cockpit-card border border-cockpit-border rounded-xl text-sm text-white placeholder-gray-500 focus:ring-2 focus:ring-aviation-500 focus:border-aviation-500 outline-none"
          />
        </div>
        <input
          type="text"
          value={subject}
          onChange={e => setSubject(e.target.value)}
          placeholder="Subject (optional)"
          className="w-full mt-2 px-4 py-2 bg-cockpit-card border border-cockpit-border rounded-xl text-sm text-white placeholder-gray-500 outline-none"
        />

        {/* Action buttons */}
        <div className="flex gap-2 mt-3">
          <button onClick={() => generate('notes')} disabled={!!loading || !query.trim()}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-aviation-600 rounded-xl text-xs font-semibold disabled:opacity-50">
            {loading === 'notes' ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />}
            Quick Notes
          </button>
          <button onClick={() => generate('content')} disabled={!!loading || !query.trim()}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-purple-600 rounded-xl text-xs font-semibold disabled:opacity-50">
            {loading === 'content' ? <Loader2 size={14} className="animate-spin" /> : <BookOpen size={14} />}
            Full Content
          </button>
          <button onClick={() => generate('explain')} disabled={!!loading || !query.trim()}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-emerald-600 rounded-xl text-xs font-semibold disabled:opacity-50">
            {loading === 'explain' ? <Loader2 size={14} className="animate-spin" /> : <Brain size={14} />}
            Explain
          </button>
        </div>
      </div>

      {/* Results */}
      <div className="p-4">
        {(content || notes) ? (
          <div className="bg-cockpit-card rounded-2xl border border-cockpit-border overflow-hidden">
            <div className="flex border-b border-cockpit-border">
              {notes && (
                <button onClick={() => setActiveTab('notes')}
                  className={`flex-1 py-3 text-xs font-semibold ${activeTab === 'notes' ? 'text-aviation-300 border-b-2 border-aviation-400' : 'text-gray-500'}`}>
                  Short Notes
                </button>
              )}
              {content && (
                <button onClick={() => setActiveTab('content')}
                  className={`flex-1 py-3 text-xs font-semibold ${activeTab === 'content' ? 'text-aviation-300 border-b-2 border-aviation-400' : 'text-gray-500'}`}>
                  Full Content
                </button>
              )}
            </div>
            <div className="p-4 card-content max-h-[60vh] overflow-y-auto">
              <ReactMarkdown>{activeTab === 'notes' ? notes : content}</ReactMarkdown>
            </div>
            <div className="flex gap-2 p-3 border-t border-cockpit-border">
              <button onClick={goQuiz}
                className="flex-1 py-2.5 bg-amber-600 rounded-xl text-xs font-semibold hover:bg-amber-500">
                Take Quiz on This
              </button>
              <button onClick={async () => {
                await fetch(`${API}/content`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ title: query, subject, content, notes }),
                });
                alert('Saved!');
              }}
                className="flex-1 py-2.5 bg-cockpit-panel rounded-xl text-xs font-semibold hover:bg-gray-700">
                Save to Library
              </button>
            </div>
          </div>
        ) : (
          <div className="text-center py-20">
            <Search size={48} className="mx-auto mb-4 text-gray-700" />
            <p className="text-gray-500 text-sm">Search any topic to generate study material</p>
          </div>
        )}
      </div>
    </div>
  );
}
