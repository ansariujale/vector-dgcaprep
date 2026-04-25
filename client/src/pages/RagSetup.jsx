import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Loader2, CheckCircle2, XCircle, AlertTriangle, Database,
  RefreshCw, Zap, BookOpen, Terminal, Copy, ExternalLink
} from 'lucide-react';
import { supabase } from '../supabaseClient';

const API = '/api';

export default function RagSetup() {
  const navigate = useNavigate();
  const [status, setStatus] = useState(null);
  const [pdfs, setPdfs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [indexing, setIndexing] = useState({});

  const authHeaders = async () => {
    try {
      const { data } = await supabase?.auth.getSession();
      const token = data?.session?.access_token;
      return token ? { Authorization: `Bearer ${token}` } : {};
    } catch {
      return {};
    }
  };

  const refresh = async () => {
    setLoading(true);
    const headers = await authHeaders();
    const [health, pdfList] = await Promise.all([
      fetch(`${API}/rag/health`).then(r => r.json()).catch(() => null),
      fetch(`${API}/pdfs`, { headers }).then(r => r.json()).catch(() => []),
    ]);
    setStatus(health);

    // Get indexing status for each PDF
    const pdfsWithStatus = await Promise.all(
      pdfList.map(async p => {
        const s = await fetch(`${API}/rag/status/${p.id}`, { headers }).then(r => r.json()).catch(() => ({ status: 'not_indexed' }));
        return { ...p, indexStatus: s };
      })
    );
    setPdfs(pdfsWithStatus);
    setLoading(false);
  };

  useEffect(() => { refresh(); }, []);

  const indexPdf = async (pdfId) => {
    setIndexing(p => ({ ...p, [pdfId]: true }));
    const headers = await authHeaders();
    const res = await fetch(`${API}/rag/index/${pdfId}`, { method: 'POST', headers });
    const data = await res.json();
    if (data.error) {
      window.vectorToast?.({ variant: 'error', title: 'Indexing failed', message: data.error });
      setIndexing(p => ({ ...p, [pdfId]: false }));
      return;
    }
    // Poll status
    const poll = setInterval(async () => {
      const s = await fetch(`${API}/rag/status/${pdfId}`, { headers }).then(r => r.json());
      setPdfs(ps => ps.map(p => p.id === pdfId ? { ...p, indexStatus: s } : p));
      if (s.status === 'completed' || s.status === 'failed') {
        clearInterval(poll);
        setIndexing(p => ({ ...p, [pdfId]: false }));
      }
    }, 2000);
  };

  const removeIndex = async (pdfId) => {
    const ok = await window.vectorConfirm?.({
      title: 'Remove index?',
      message: 'Are you sure you want to remove indexed data for this PDF?',
      confirmText: 'Remove',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;
    const headers = await authHeaders();
    await fetch(`${API}/rag/index/${pdfId}`, { method: 'DELETE', headers });
    refresh();
  };

  const copyCmd = (cmd) => {
    navigator.clipboard.writeText(cmd);
    window.vectorToast?.({ variant: 'success', title: 'Copied', message: 'Copied to clipboard.' });
  };

  if (loading) return <div className="flex items-center justify-center h-screen bg-[#0B0B0C]"><Loader2 size={24} className="animate-spin text-white/70" /></div>;

  const ollamaReady = status?.ollama?.ok;
  const embedReady = status?.ollama?.hasEmbed;
  const genReady = status?.ollama?.hasGen;
  const allReady = ollamaReady && embedReady && genReady;

  return (
    <div className="min-h-screen pb-20 bg-[#0B0B0C]">
      <div className="sticky top-0 z-40 bg-[#0B0B0C]/95 backdrop-blur-xl px-4 py-3 border-b border-white/5">
        <div className="flex items-start gap-3">
          <button onClick={() => navigate(-1)} className="text-gray-400 hover:text-white transition-colors"><ArrowLeft size={20} /></button>
          <div className="h-12 w-12 rounded-2xl bg-[#161618] flex items-center justify-center mt-1 shrink-0">
            <Database size={24} className="text-white/85" />
          </div>
          <div className="flex-1">
            <h1 className="text-lg font-bold leading-[1.28]">RAG System</h1>
            <p className="mt-2 text-base text-gray-400 leading-relaxed">Local AI that reads your reference books</p>
          </div>
          <button onClick={refresh} className="p-2 text-gray-400 hover:text-white transition-colors"><RefreshCw size={16} /></button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Status Overview */}
        <div className={`rounded-2xl p-4 ${allReady ? 'bg-green-500/10' : 'bg-amber-500/10'}`}>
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
            <p className="text-xs text-gray-300 mt-3">
              <Zap size={12} className="inline text-amber-300" /> {status.indexedChunks} chunks indexed from {status.indexedPdfs} PDFs
            </p>
          )}
        </div>

        {/* Setup Instructions */}
        {!allReady && (
          <div className="bg-[#161618] rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-1.5"><Terminal size={14} /> Setup Instructions</h3>
            <p className="text-xs text-gray-400">Ollama runs AI locally on your machine. Free, private, no API key needed.</p>

            <Step num={1} done={false}>
              <p className="text-xs mb-2">Install Ollama</p>
              <a href="https://ollama.com/download" target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-amber-500 text-black rounded-lg text-xs font-semibold hover:bg-amber-400 transition-colors">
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
              <p className="text-xs text-gray-500 mt-2">After installing Ollama, it runs automatically on <code className="bg-[#0F0F10] px-1 rounded">localhost:11434</code>. Then click refresh above.</p>
            )}
          </div>
        )}

        {/* PDFs & Indexing */}
        <div className="bg-[#161618] rounded-xl p-4">
          <h3 className="text-sm font-bold mb-3 flex items-center gap-1.5">
            <BookOpen size={14} /> Your Reference Books
          </h3>
          {pdfs.length === 0 ? (
            <div className="text-center py-6">
              <VectorFullLogo className="mx-auto mb-3" />
              <p className="text-xs text-gray-400">No PDFs uploaded yet</p>
              <button onClick={() => navigate('/library')}
                className="mt-3 px-4 py-2 bg-amber-500 text-black rounded-lg text-xs font-semibold hover:bg-amber-400 transition-colors">
                Go to Library
              </button>
            </div>
          ) : (
            <div className="space-y-0">
              {pdfs.map((pdf, idx) => {
                const s = pdf.indexStatus || { status: 'not_indexed' };
                const isIndexing = indexing[pdf.id] || s.status === 'indexing';
                const isDone = s.status === 'completed';
                const isFailed = s.status === 'failed';
                const progress = s.total_chunks > 0 ? Math.round((s.indexed_chunks / s.total_chunks) * 100) : 0;

                return (
                  <div key={pdf.id}>
                    <div className="group rounded-xl p-3.5 hover:bg-white/5 transition-colors">
                      <div className="flex items-start gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{pdf.originalName}</p>
                          <p className="text-xs text-gray-500">{pdf.moduleId || 'No module'} · {(pdf.size / 1024 / 1024).toFixed(1)} MB</p>
                        </div>
                        <div className="shrink-0">
                          {isDone && <CheckCircle2 size={16} className="text-green-400" />}
                          {isFailed && <XCircle size={16} className="text-red-400" />}
                          {isIndexing && <Loader2 size={16} className="animate-spin text-amber-300" />}
                        </div>
                      </div>

                    {isIndexing && (
                      <div className="mt-2">
                        <div className="w-full bg-white/10 rounded-full h-1.5">
                          <div className="bg-amber-400 h-1.5 rounded-full transition-all" style={{ width: `${progress}%` }} />
                        </div>
                        <p className="text-xs text-gray-500 mt-1">
                          Indexing {s.indexed_chunks || 0}/{s.total_chunks || '?'} chunks ({progress}%)
                        </p>
                      </div>
                    )}

                    {isDone && (
                      <p className="text-xs text-green-400 mt-1">{s.total_chunks} chunks indexed</p>
                    )}

                    {isFailed && (
                      <p className="text-xs text-red-400 mt-1">{s.error}</p>
                    )}

                      <div className="flex gap-2 mt-2">
                        {!isDone && !isIndexing && allReady && (
                          <button
                            onClick={() => indexPdf(pdf.id)}
                            className="flex-1 py-2 bg-amber-500 text-black rounded text-xs font-semibold hover:bg-amber-400 transition-colors"
                          >
                            Index Now
                          </button>
                        )}
                        {(isDone || isFailed) && (
                          <button
                            onClick={() => removeIndex(pdf.id)}
                            className="px-2 py-2 bg-red-500/20 text-red-400 rounded text-xs font-semibold hover:bg-red-500/30 transition-colors"
                          >
                            Remove Index
                          </button>
                        )}
                        {!allReady && !isDone && (
                          <p className="text-xs text-gray-500 italic">Install Ollama first</p>
                        )}
                      </div>
                    </div>
                    {idx < pdfs.length - 1 && <div className="mx-3 border-t border-white/10" />}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-[#161618] rounded-xl p-4">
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
    <div className={`rounded-lg p-2 text-center ${ok ? 'bg-green-500/10' : 'bg-red-500/10'}`}>
      {ok ? <CheckCircle2 size={14} className="text-green-400 mx-auto mb-1" /> : <XCircle size={14} className="text-red-400 mx-auto mb-1" />}
      <p className="text-[9px] text-gray-400">{label}</p>
      <p className={`text-[10px] font-bold ${ok ? 'text-green-400' : 'text-red-400'}`}>{ok ? 'Ready' : 'Missing'}</p>
    </div>
  );
}

function Step({ num, done, children }) {
  return (
    <div className={`rounded-lg p-3 ${done ? 'bg-green-500/10' : 'bg-[#0F0F10]'}`}>
      <div className="flex items-start gap-2">
        <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${done ? 'bg-green-500/20 text-green-400' : 'bg-amber-500/20 text-amber-300'}`}>
          {done ? <CheckCircle2 size={12} /> : num}
        </div>
        <div className="flex-1">{children}</div>
      </div>
    </div>
  );
}

function VectorFullLogo({ className = '' }) {
  return (
    <div className={`inline-flex items-center gap-3 rounded-2xl bg-[#161618] px-4 py-2.5 ${className}`}>
      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F0F10] text-white">
        <svg width="24" height="21" viewBox="0 0 28 25" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <path d="M2.74273 10.4703H0.746094L6.50912 24.4928H8.27887C8.27887 24.4928 9.01775 17.104 14.2688 10.4703C20.7579 2.27257 27.7461 0.492798 27.7461 0.492798C27.7461 0.492798 19.578 1.89505 13.3612 8.31302C9.21444 12.0094 6.50912 19.4231 6.50912 19.4231L2.74273 10.4703Z" stroke="currentColor" />
        </svg>
      </span>
      <span className="text-xl font-extrabold tracking-tight text-white">Vector</span>
    </div>
  );
}

function CodeBlock({ cmd, onCopy }) {
  return (
    <div className="flex items-center gap-2 bg-[#0F0F10] rounded p-2 font-mono">
      <code className="flex-1 text-xs text-gray-200">{cmd}</code>
      <button onClick={() => onCopy(cmd)} className="p-1 text-gray-500 hover:text-white transition-colors"><Copy size={12} /></button>
    </div>
  );
}
