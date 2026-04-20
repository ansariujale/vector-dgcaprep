import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Loader2, CheckCircle2, XCircle, AlertTriangle, Database,
  RefreshCw, Zap, BookOpen, Terminal, Copy, ExternalLink
} from 'lucide-react';

const API = '/api';

export default function RagSetup() {
  const navigate = useNavigate();
  const [status, setStatus] = useState(null);
  const [pdfs, setPdfs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [indexing, setIndexing] = useState({});

  const refresh = async () => {
    setLoading(true);
    const [health, pdfList] = await Promise.all([
      fetch(`${API}/rag/health`).then(r => r.json()).catch(() => null),
      fetch(`${API}/pdfs`).then(r => r.json()).catch(() => []),
    ]);
    setStatus(health);

    // Get indexing status for each PDF
    const pdfsWithStatus = await Promise.all(
      pdfList.map(async p => {
        const s = await fetch(`${API}/rag/status/${p.id}`).then(r => r.json()).catch(() => ({ status: 'not_indexed' }));
        return { ...p, indexStatus: s };
      })
    );
    setPdfs(pdfsWithStatus);
    setLoading(false);
  };

  useEffect(() => { refresh(); }, []);

  const indexPdf = async (pdfId) => {
    setIndexing(p => ({ ...p, [pdfId]: true }));
    const res = await fetch(`${API}/rag/index/${pdfId}`, { method: 'POST' });
    const data = await res.json();
    if (data.error) {
      alert(data.error);
      setIndexing(p => ({ ...p, [pdfId]: false }));
      return;
    }
    // Poll status
    const poll = setInterval(async () => {
      const s = await fetch(`${API}/rag/status/${pdfId}`).then(r => r.json());
      setPdfs(ps => ps.map(p => p.id === pdfId ? { ...p, indexStatus: s } : p));
      if (s.status === 'completed' || s.status === 'failed') {
        clearInterval(poll);
        setIndexing(p => ({ ...p, [pdfId]: false }));
      }
    }, 2000);
  };

  const removeIndex = async (pdfId) => {
    if (!confirm('Remove indexed data for this PDF?')) return;
    await fetch(`${API}/rag/index/${pdfId}`, { method: 'DELETE' });
    refresh();
  };

  const copyCmd = (cmd) => {
    navigator.clipboard.writeText(cmd);
    alert('Copied to clipboard!');
  };

  if (loading) return <div className="flex items-center justify-center h-screen"><Loader2 size={24} className="animate-spin text-aviation-400" /></div>;

  const ollamaReady = status?.ollama?.ok;
  const embedReady = status?.ollama?.hasEmbed;
  const genReady = status?.ollama?.hasGen;
  const allReady = ollamaReady && embedReady && genReady;

  return (
    <div className="pb-20">
      <div className="sticky top-0 z-40 bg-cockpit-dark/95 backdrop-blur-lg px-4 py-3 border-b border-cockpit-border">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)}><ArrowLeft size={20} /></button>
          <div className="flex-1">
            <h1 className="text-lg font-bold flex items-center gap-2">
              <Database size={18} className="text-cockpit-glow" /> RAG System
            </h1>
            <p className="text-[10px] text-gray-500">Local AI that reads your reference books</p>
          </div>
          <button onClick={refresh} className="p-2 text-gray-400 hover:text-white"><RefreshCw size={16} /></button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Status Overview */}
        <div className={`rounded-2xl p-4 border ${allReady ? 'bg-green-500/5 border-green-500/20' : 'bg-amber-500/5 border-amber-500/20'}`}>
          <div className="flex items-center gap-2 mb-2">
            {allReady ? <CheckCircle2 size={20} className="text-green-400" /> : <AlertTriangle size={20} className="text-amber-400" />}
            <h2 className="text-sm font-bold">{allReady ? 'RAG System Ready' : 'Setup Required'}</h2>
          </div>

          <div className="grid grid-cols-3 gap-2 mt-3">
            <StatusPill label="Ollama" ok={ollamaReady} />
            <StatusPill label="Embedding Model" ok={embedReady} />
            <StatusPill label="LLM Model" ok={genReady} />
          </div>

          {status?.indexedChunks > 0 && (
            <p className="text-xs text-gray-400 mt-3">
              <Zap size={12} className="inline text-cockpit-glow" /> {status.indexedChunks} chunks indexed from {status.indexedPdfs} PDFs
            </p>
          )}
        </div>

        {/* Setup Instructions */}
        {!allReady && (
          <div className="bg-cockpit-card rounded-xl border border-cockpit-border p-4 space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-1.5"><Terminal size={14} /> Setup Instructions</h3>
            <p className="text-xs text-gray-400">Ollama runs AI locally on your machine. Free, private, no API key needed.</p>

            <Step num={1} done={false}>
              <p className="text-xs mb-2">Install Ollama</p>
              <a href="https://ollama.com/download" target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-aviation-600 rounded-lg text-xs font-semibold">
                Download Ollama <ExternalLink size={12} />
              </a>
            </Step>

            {ollamaReady && !embedReady && (
              <Step num={2} done={embedReady}>
                <p className="text-xs mb-2">Pull the embedding model (137 MB)</p>
                <CodeBlock cmd={`ollama pull ${status?.requiredModels?.embedding || 'nomic-embed-text'}`} onCopy={copyCmd} />
              </Step>
            )}

            {ollamaReady && !genReady && (
              <Step num={3} done={genReady}>
                <p className="text-xs mb-2">Pull the LLM (2 GB, answers questions)</p>
                <CodeBlock cmd={`ollama pull ${status?.requiredModels?.generation || 'llama3.2'}`} onCopy={copyCmd} />
              </Step>
            )}

            {!ollamaReady && (
              <p className="text-xs text-gray-500 mt-2">After installing Ollama, it runs automatically on <code className="bg-cockpit-panel px-1 rounded">localhost:11434</code>. Then click refresh above.</p>
            )}
          </div>
        )}

        {/* PDFs & Indexing */}
        <div className="bg-cockpit-card rounded-xl border border-cockpit-border p-4">
          <h3 className="text-sm font-bold mb-3 flex items-center gap-1.5">
            <BookOpen size={14} /> Your Reference Books
          </h3>
          {pdfs.length === 0 ? (
            <div className="text-center py-6">
              <BookOpen size={32} className="mx-auto mb-2 text-gray-700" />
              <p className="text-xs text-gray-400">No PDFs uploaded yet</p>
              <button onClick={() => navigate('/library')}
                className="mt-3 px-4 py-2 bg-aviation-600 rounded-lg text-xs font-semibold">
                Go to Library
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {pdfs.map(pdf => {
                const s = pdf.indexStatus || { status: 'not_indexed' };
                const isIndexing = indexing[pdf.id] || s.status === 'indexing';
                const isDone = s.status === 'completed';
                const isFailed = s.status === 'failed';
                const progress = s.total_chunks > 0 ? Math.round((s.indexed_chunks / s.total_chunks) * 100) : 0;

                return (
                  <div key={pdf.id} className="bg-cockpit-panel rounded-lg p-3">
                    <div className="flex items-start gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium truncate">{pdf.originalName}</p>
                        <p className="text-[10px] text-gray-500">{pdf.moduleId || 'No module'} · {(pdf.size / 1024 / 1024).toFixed(1)} MB</p>
                      </div>
                      <div className="shrink-0">
                        {isDone && <CheckCircle2 size={16} className="text-green-400" />}
                        {isFailed && <XCircle size={16} className="text-red-400" />}
                        {isIndexing && <Loader2 size={16} className="animate-spin text-aviation-400" />}
                      </div>
                    </div>

                    {isIndexing && (
                      <div className="mt-2">
                        <div className="w-full bg-cockpit-dark rounded-full h-1">
                          <div className="bg-aviation-500 h-1 rounded-full transition-all" style={{ width: `${progress}%` }} />
                        </div>
                        <p className="text-[10px] text-gray-500 mt-1">
                          Indexing {s.indexed_chunks || 0}/{s.total_chunks || '?'} chunks ({progress}%)
                        </p>
                      </div>
                    )}

                    {isDone && (
                      <p className="text-[10px] text-green-400 mt-1">{s.total_chunks} chunks indexed</p>
                    )}

                    {isFailed && (
                      <p className="text-[10px] text-red-400 mt-1">{s.error}</p>
                    )}

                    <div className="flex gap-2 mt-2">
                      {!isDone && !isIndexing && allReady && (
                        <button onClick={() => indexPdf(pdf.id)}
                          className="flex-1 py-1.5 bg-aviation-600 rounded text-[10px] font-semibold">
                          Index Now
                        </button>
                      )}
                      {(isDone || isFailed) && (
                        <button onClick={() => removeIndex(pdf.id)}
                          className="px-2 py-1.5 bg-red-500/20 text-red-400 rounded text-[10px] font-semibold">
                          Remove Index
                        </button>
                      )}
                      {!allReady && !isDone && (
                        <p className="text-[10px] text-gray-500 italic">Install Ollama first</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* How it works */}
        <div className="bg-cockpit-card rounded-xl border border-cockpit-border p-4">
          <h3 className="text-sm font-bold mb-2">How RAG Works</h3>
          <ol className="text-xs text-gray-400 space-y-1 list-decimal ml-4">
            <li>Upload your reference PDFs (Jeppesen, EASA, etc.)</li>
            <li>System extracts text → splits into chunks → generates embeddings</li>
            <li>When you ask a question, it finds the most relevant book passages</li>
            <li>Local AI generates an answer grounded in those passages</li>
            <li>Answers include citations pointing to exact book/page</li>
          </ol>
        </div>
      </div>
    </div>
  );
}

function StatusPill({ label, ok }) {
  return (
    <div className={`rounded-lg p-2 text-center border ${ok ? 'bg-green-500/10 border-green-500/30' : 'bg-red-500/10 border-red-500/30'}`}>
      {ok ? <CheckCircle2 size={14} className="text-green-400 mx-auto mb-1" /> : <XCircle size={14} className="text-red-400 mx-auto mb-1" />}
      <p className="text-[9px] text-gray-400">{label}</p>
      <p className={`text-[10px] font-bold ${ok ? 'text-green-400' : 'text-red-400'}`}>{ok ? 'Ready' : 'Missing'}</p>
    </div>
  );
}

function Step({ num, done, children }) {
  return (
    <div className={`rounded-lg p-3 border ${done ? 'bg-green-500/5 border-green-500/20' : 'bg-cockpit-panel border-gray-700'}`}>
      <div className="flex items-start gap-2">
        <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${done ? 'bg-green-500/20 text-green-400' : 'bg-aviation-600/20 text-aviation-300'}`}>
          {done ? <CheckCircle2 size={12} /> : num}
        </div>
        <div className="flex-1">{children}</div>
      </div>
    </div>
  );
}

function CodeBlock({ cmd, onCopy }) {
  return (
    <div className="flex items-center gap-2 bg-cockpit-dark rounded p-2 font-mono">
      <code className="flex-1 text-xs text-cockpit-glow">{cmd}</code>
      <button onClick={() => onCopy(cmd)} className="p-1 text-gray-500 hover:text-white"><Copy size={12} /></button>
    </div>
  );
}
