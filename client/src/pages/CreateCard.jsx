import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import {
  ArrowLeft, Loader2, FileText, Upload, BookOpen, Sparkles,
  CheckCircle2, AlertTriangle, Database
} from 'lucide-react';

const API = '/api';

export default function CreateCard() {
  const navigate = useNavigate();
  const [mode, setMode] = useState('paste'); // 'paste' | 'pdf'
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  // Paste mode state
  const [text, setText] = useState('');
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('General');

  // PDF mode state
  const [pdfs, setPdfs] = useState([]);
  const [selectedPdf, setSelectedPdf] = useState('');
  const [cardCount, setCardCount] = useState(3);

  useEffect(() => {
    setLoading(true);
    fetch(`${API}/rag/stats`).then(r => r.json()).then(data => {
      const indexed = data.pdfs?.filter(p => p.status === 'completed') || [];
      setPdfs(indexed);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const generateFromText = async () => {
    if (text.trim().length < 50) {
      setError('Please paste at least 50 characters of study material');
      return;
    }
    setGenerating(true);
    setError('');
    setResult(null);
    try {
      const res = await fetch(`${API}/rag/cards/from-text`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, title, subject }),
      });
      const data = await res.json();
      if (data.error) setError(data.error);
      else setResult({ cards: [data.card] });
    } catch (e) { setError('Connection error. Is Ollama running?'); }
    setGenerating(false);
  };

  const generateFromPdf = async () => {
    if (!selectedPdf) { setError('Pick a PDF first'); return; }
    setGenerating(true);
    setError('');
    setResult(null);
    try {
      const res = await fetch(`${API}/rag/cards/from-pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pdfId: Number(selectedPdf), count: cardCount }),
      });
      const data = await res.json();
      if (data.error) setError(data.error);
      else setResult(data);
    } catch (e) { setError('Connection error. Is Ollama running?'); }
    setGenerating(false);
  };

  const resetForm = () => {
    setResult(null); setError(''); setText(''); setTitle('');
  };

  if (loading) return <div className="flex items-center justify-center h-screen"><Loader2 size={24} className="animate-spin text-aviation-400" /></div>;

  return (
    <div className="pb-20">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-cockpit-dark/95 backdrop-blur-lg px-4 py-3 border-b border-cockpit-border">
        <div className="flex items-center gap-3 mb-3">
          <button onClick={() => navigate(-1)}><ArrowLeft size={20} /></button>
          <div>
            <h1 className="text-lg font-bold flex items-center gap-2">
              <Sparkles size={18} className="text-cockpit-glow" /> Create Study Card
            </h1>
            <p className="text-[10px] text-gray-500">From your own material — 100% local AI</p>
          </div>
        </div>

        {/* Mode tabs */}
        <div className="flex gap-2">
          <button onClick={() => setMode('paste')}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${mode === 'paste' ? 'bg-aviation-600' : 'bg-cockpit-panel text-gray-400'}`}>
            <FileText size={14} /> Paste Text
          </button>
          <button onClick={() => setMode('pdf')}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${mode === 'pdf' ? 'bg-aviation-600' : 'bg-cockpit-panel text-gray-400'}`}>
            <BookOpen size={14} /> From PDF
          </button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Result display */}
        {result?.cards?.length > 0 && (
          <div className="space-y-3">
            <div className="bg-green-500/10 rounded-xl border border-green-500/30 p-3 flex items-center gap-2">
              <CheckCircle2 size={16} className="text-green-400 shrink-0" />
              <p className="text-xs text-green-400">
                Created {result.cards.length} card{result.cards.length > 1 ? 's' : ''} · added to your Feed
              </p>
            </div>

            {result.cards.map((card, i) => (
              <div key={i} className="bg-cockpit-card rounded-xl border border-cockpit-border overflow-hidden">
                <div className="p-4">
                  <p className="text-sm font-bold mb-1">{card.title}</p>
                  <p className="text-[10px] text-gray-500 mb-3">{card.subject}{card.source ? ` · ${card.source}` : ''}{card.page ? ` · p.${card.page}` : ''}</p>
                  <div className="card-content text-xs">
                    <ReactMarkdown>{card.content}</ReactMarkdown>
                  </div>
                </div>
              </div>
            ))}

            <div className="flex gap-2">
              <button onClick={resetForm}
                className="flex-1 py-2.5 bg-aviation-600 rounded-xl text-xs font-semibold">
                Create Another
              </button>
              <button onClick={() => navigate('/')}
                className="flex-1 py-2.5 bg-cockpit-panel rounded-xl text-xs font-semibold">
                View in Feed
              </button>
            </div>
          </div>
        )}

        {/* Error display */}
        {error && (
          <div className="bg-red-500/10 rounded-xl border border-red-500/30 p-3 flex items-center gap-2">
            <AlertTriangle size={16} className="text-red-400 shrink-0" />
            <p className="text-xs text-red-400">{error}</p>
          </div>
        )}

        {!result && mode === 'paste' && (
          <>
            <div className="bg-cockpit-card rounded-xl border border-cockpit-border p-4 space-y-3">
              <input type="text" value={title} onChange={e => setTitle(e.target.value)}
                placeholder="Card title (optional)"
                className="w-full px-3 py-2.5 bg-cockpit-panel border border-gray-700 rounded-lg text-sm outline-none" />
              <input type="text" value={subject} onChange={e => setSubject(e.target.value)}
                placeholder="Subject (e.g., Electrical, Materials)"
                className="w-full px-3 py-2.5 bg-cockpit-panel border border-gray-700 rounded-lg text-sm outline-none" />
              <div>
                <label className="text-xs text-gray-400 mb-1 block">Your Study Material</label>
                <textarea value={text} onChange={e => setText(e.target.value)}
                  placeholder="Paste your notes, textbook excerpts, or any study material here (minimum 50 characters)..."
                  className="w-full px-3 py-2.5 bg-cockpit-panel border border-gray-700 rounded-lg text-xs outline-none resize-none h-56" />
                <p className="text-[10px] text-gray-600 mt-1">{text.length} characters</p>
              </div>
              <button onClick={generateFromText} disabled={generating || text.trim().length < 50}
                className="w-full py-3 bg-aviation-600 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50">
                {generating ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                {generating ? 'Creating card (local AI)...' : 'Generate Study Card'}
              </button>
            </div>

            <div className="bg-aviation-500/5 rounded-xl border border-aviation-500/20 p-3">
              <p className="text-[10px] text-gray-400">
                <strong className="text-aviation-300">Tip:</strong> Paste book paragraphs, handwritten notes (typed), or lecture excerpts. The AI will restructure them into clean, exam-ready study cards. Everything runs locally — no data sent to any cloud.
              </p>
            </div>
          </>
        )}

        {!result && mode === 'pdf' && (
          <>
            {pdfs.length === 0 ? (
              <div className="bg-cockpit-card rounded-xl border border-cockpit-border p-6 text-center">
                <Database size={40} className="mx-auto mb-3 text-gray-700" />
                <p className="text-sm text-gray-400 mb-2">No indexed PDFs yet</p>
                <p className="text-xs text-gray-600 mb-4">Upload PDFs in the Library and index them to generate cards from them.</p>
                <div className="flex gap-2 justify-center">
                  <button onClick={() => navigate('/library')}
                    className="px-4 py-2 bg-aviation-600 rounded-lg text-xs font-semibold">Go to Library</button>
                  <button onClick={() => navigate('/rag-setup')}
                    className="px-4 py-2 bg-cockpit-panel rounded-lg text-xs font-semibold">RAG Setup</button>
                </div>
              </div>
            ) : (
              <>
                <div className="bg-cockpit-card rounded-xl border border-cockpit-border p-4 space-y-3">
                  <div>
                    <label className="text-xs text-gray-400 mb-1 block">Pick an indexed PDF</label>
                    <select value={selectedPdf} onChange={e => setSelectedPdf(e.target.value)}
                      className="w-full px-3 py-2.5 bg-cockpit-panel border border-gray-700 rounded-lg text-sm outline-none">
                      <option value="">Select a PDF...</option>
                      {pdfs.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.original_name} ({p.total_chunks} chunks)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-gray-400 mb-1 block">How many cards? ({cardCount})</label>
                    <input type="range" min="1" max="10" value={cardCount}
                      onChange={e => setCardCount(Number(e.target.value))}
                      className="w-full accent-aviation-500" />
                    <div className="flex justify-between text-[10px] text-gray-600">
                      <span>1</span><span>5</span><span>10</span>
                    </div>
                  </div>
                  <button onClick={generateFromPdf} disabled={generating || !selectedPdf}
                    className="w-full py-3 bg-aviation-600 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50">
                    {generating ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                    {generating ? `Creating ${cardCount} cards (local AI)...` : `Generate ${cardCount} Cards`}
                  </button>
                </div>

                <div className="bg-aviation-500/5 rounded-xl border border-aviation-500/20 p-3">
                  <p className="text-[10px] text-gray-400">
                    <strong className="text-aviation-300">How it works:</strong> The AI reads different sections of your PDF and creates {cardCount} unique cards. Each card includes citations back to the book.
                  </p>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
