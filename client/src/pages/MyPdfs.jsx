import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Upload, Loader2, FileText, Brain, Trash2, Eye,
  CheckCircle2, AlertTriangle, BookOpen, RefreshCw, Sparkles,
  Clock, ChevronDown, Tag
} from 'lucide-react';
import { supabase } from '../supabaseClient';

const API = '/api';

export default function MyPdfs() {
  const navigate = useNavigate();
  const fileRef = useRef(null);
  const moduleWrapRef = useRef(null);
  const [pdfs, setPdfs] = useState([]);
  const [modules, setModules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploadModule, setUploadModule] = useState('');
  const [moduleOpen, setModuleOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState('');
  const [error, setError] = useState('');
  const [generatingFor, setGeneratingFor] = useState(null);
  const [ragOk, setRagOk] = useState(false);
  const [questionCount, setQuestionCount] = useState(5);

  const authHeaders = async () => {
    try {
      const { data } = await supabase?.auth.getSession();
      const token = data?.session?.access_token;
      return token ? { Authorization: `Bearer ${token}` } : {};
    } catch {
      return {};
    }
  };

  const openPdf = async (pdfId) => {
    try {
      const { data } = await supabase?.auth.getSession();
      const token = data?.session?.access_token;
      if (!token) return setError('You are not logged in.');
      const url = `${API}/pdfs/${pdfId}/download?token=${encodeURIComponent(token)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      setError('Could not open PDF.');
    }
  };

  const fetchAll = async () => {
    setLoading(true);
    try {
      const headers = await authHeaders();
      const [pdfList, mods, health] = await Promise.all([
        fetch(`${API}/pdfs`, { headers }).then(r => r.json()).catch(() => []),
        fetch(`${API}/pdf-merge/modules`).then(r => r.json()).catch(() => []),
        fetch(`${API}/rag/health`).then(r => r.json()).catch(() => ({ ollama: { ok: false } })),
      ]);

      // Get indexing status for each PDF
      const withStatus = await Promise.all(
        pdfList.map(async p => {
          const s = await fetch(`${API}/rag/status/${p.id}`, { headers }).then(r => r.json()).catch(() => ({ status: 'not_indexed' }));
          return { ...p, indexStatus: s };
        })
      );

      setPdfs(withStatus.filter(p => !p.isMerged)); // only show individual PDFs
      setModules(mods);
      setRagOk(health.ollama?.ok && health.ollama?.hasEmbed && health.ollama?.hasGen);
    } catch (e) {
      setError('Could not load PDFs');
    }
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  useEffect(() => {
    if (!moduleOpen) return;
    const onDown = (e) => {
      const el = moduleWrapRef.current;
      if (!el) return;
      if (el.contains(e.target)) return;
      setModuleOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [moduleOpen]);

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 300 * 1024 * 1024) {
      setError('File too large (max 300MB)');
      e.target.value = '';
      return;
    }
    setUploading(true);
    setError('');
    setUploadMsg('');

    const formData = new FormData();
    formData.append('pdf', file);
    formData.append('moduleId', uploadModule || '');
    formData.append('subject', uploadModule ? (modules.find(m => m.id === uploadModule)?.short || 'General') : 'General');

    try {
      const headers = await authHeaders();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 180000);
      const res = await fetch(`${API}/pdfs/upload`, {
        method: 'POST', headers, body: formData, signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Upload failed' }));
        throw new Error(err.error || `HTTP ${res.status}`);
      }
      const data = await res.json();
      setUploadMsg(`Uploaded "${file.name}" (${data.totalPages || '?'} pages). ${ragOk ? 'Indexing in background...' : 'Install Ollama to enable MCQ generation.'}`);
      setTimeout(() => setUploadMsg(''), 8000);
      fetchAll();
    } catch (e) {
      setError(e.name === 'AbortError' ? 'Upload timed out (large PDF?)' : e.message);
    }
    setUploading(false);
    e.target.value = '';
  };

  const generateMcqs = async (pdf) => {
    setGeneratingFor(pdf.id);
    setError('');
    try {
      const headers = { ...(await authHeaders()), 'Content-Type': 'application/json' };
      const res = await fetch(`${API}/rag/mcqs-from-pdf`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ pdfId: pdf.id, count: questionCount }),
      });
      const data = await res.json();
      if (data.error) {
        setError(data.error);
      } else if (data.mcqs && data.mcqs.length > 0) {
        // Store MCQs in sessionStorage and launch Quiz
        sessionStorage.setItem('preloadedQuiz', JSON.stringify({
          mcqs: data.mcqs,
          topic: pdf.originalName.replace(/\.pdf$/i, ''),
          subject: pdf.moduleId || 'General',
          source: 'pdf',
        }));
        navigate('/quiz?preloaded=true');
      } else {
        setError('No questions could be generated from this PDF');
      }
    } catch (e) {
      setError('Failed to generate MCQs: ' + e.message);
    }
    setGeneratingFor(null);
  };

  const deletePdf = async (id) => {
    const ok = await window.vectorConfirm?.({
      title: 'Delete PDF?',
      message: 'Are you sure you want to delete this PDF and all its indexed data?',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      const headers = await authHeaders();
      await fetch(`${API}/rag/index/${id}`, { method: 'DELETE', headers }).catch(() => {});
      await fetch(`${API}/pdfs/${id}`, { method: 'DELETE', headers });
      fetchAll();
      window.vectorToast?.({ variant: 'success', title: 'Deleted', message: 'PDF deleted.' });
    } catch (e) {
      setError('Delete failed');
    }
  };

  const reindex = async (id) => {
    setError('');
    try {
      const headers = await authHeaders();
      const res = await fetch(`${API}/rag/index/${id}`, { method: 'POST', headers });
      const data = await res.json();
      if (data.error) { setError(data.error); return; }
      // Poll status
      const poll = setInterval(() => fetchAll(), 3000);
      setTimeout(() => clearInterval(poll), 600000);
    } catch (e) {
      setError('Re-index failed');
    }
  };

  const fmtSize = (b) => b < 1024 * 1024 ? (b / 1024).toFixed(0) + ' KB' : (b / (1024 * 1024)).toFixed(1) + ' MB';

  if (loading) return <div className="flex items-center justify-center h-screen bg-cockpit-dark"><Loader2 size={24} className="animate-spin text-gray-400" /></div>;

  return (
    <div className="min-h-screen pb-20 bg-cockpit-dark">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-cockpit-dark/95 backdrop-blur-xl px-5 py-4 border-b border-cockpit-border">
        <div className="flex items-center gap-3 mb-3">
          <button onClick={() => navigate(-1)} className="text-gray-400 hover:text-white transition-colors shrink-0"><ArrowLeft size={20} /></button>
          <div className="h-12 w-12 rounded-2xl bg-cockpit-card border border-cockpit-border flex items-center justify-center shrink-0">
            <BookOpen size={24} className="text-gray-200" />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-extrabold leading-none">My PDFs</h1>
            <p className="mt-1.5 text-base text-gray-400 leading-relaxed">
              {pdfs.length} PDF{pdfs.length !== 1 ? 's' : ''} · Upload & practice
            </p>
          </div>
          <button onClick={fetchAll} className="p-2 text-gray-400 hover:text-white transition-colors shrink-0"><RefreshCw size={14} /></button>
        </div>

        {/* Upload section */}
        <div className="bg-cockpit-card border border-cockpit-border rounded-xl p-3.5">
          <p className="text-xs text-gray-400 mb-2 font-medium">Upload your PDF to practice from it</p>
          <div className="flex flex-col sm:flex-row gap-2">
            <div ref={moduleWrapRef} className="relative w-full sm:flex-1 min-w-0">
              <button
                type="button"
                onClick={() => setModuleOpen(v => !v)}
                className="w-full min-w-0 px-3 py-2.5 bg-cockpit-panel border border-cockpit-border rounded-lg text-sm outline-none flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Tag size={14} className="text-gray-500 shrink-0" />
                  <span className="truncate text-gray-200">
                    {uploadModule ? (modules.find(m => m.id === uploadModule)?.label || 'Selected module') : 'Tag module (optional)'}
                  </span>
                </span>
                <ChevronDown size={16} className={`text-gray-500 shrink-0 transition-transform ${moduleOpen ? 'rotate-180' : ''}`} />
              </button>

              <div
                className={`absolute left-0 right-0 mt-2 rounded-xl border border-cockpit-border bg-cockpit-card/95 backdrop-blur-xl overflow-hidden ${moduleOpen ? 'block' : 'hidden'}`}
              >
                <div className="max-h-56 overflow-y-auto">
                  <button
                    type="button"
                    onClick={() => { setUploadModule(''); setModuleOpen(false); }}
                    className={`w-full text-left px-3 py-2 text-xs font-semibold hover:bg-[rgb(var(--overlay)/0.06)] ${
                      !uploadModule ? 'text-cockpit-glow' : 'text-gray-200'
                    }`}
                  >
                    No module tag
                  </button>
                  <div className="border-t border-cockpit-border" />
                  {modules.map(m => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => { setUploadModule(m.id); setModuleOpen(false); }}
                      className={`w-full text-left px-3 py-2 hover:bg-[rgb(var(--overlay)/0.06)] ${
                        uploadModule === m.id ? 'bg-[rgb(var(--overlay)/0.05)]' : ''
                      }`}
                      title={m.label}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-gray-200 leading-snug whitespace-normal break-words">{m.label}</p>
                        {!!m.short && <span className="text-[10px] text-gray-500 shrink-0">{m.short}</span>}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <label className={`w-full sm:w-auto flex items-center justify-center gap-1.5 px-3 py-2.5 bg-amber-500 text-black rounded-lg text-sm font-semibold cursor-pointer shrink-0 transition-colors ${uploading ? 'opacity-50' : 'hover:bg-amber-400'}`}>
              {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
              {uploading ? 'Uploading...' : 'Upload PDF'}
              <input ref={fileRef} type="file" accept=".pdf" onChange={handleUpload} className="hidden" disabled={uploading} />
            </label>
          </div>
        </div>
      </div>

      <div className="p-5 space-y-4">
        {/* Messages */}
        {uploadMsg && (
          <div className="bg-green-500/10 rounded-xl p-3 flex items-start gap-2">
            <CheckCircle2 size={14} className="text-green-400 shrink-0 mt-0.5" />
            <p className="text-xs text-green-400">{uploadMsg}</p>
          </div>
        )}
        {error && (
          <div className="bg-red-500/10 rounded-xl p-3 flex items-start gap-2">
            <AlertTriangle size={14} className="text-red-400 shrink-0 mt-0.5" />
            <p className="text-xs text-red-400">{error}</p>
          </div>
        )}

        {!ragOk && pdfs.length > 0 && (
          <div className="rounded-xl bg-amber-500/10 px-3 py-2.5 flex items-start gap-2">
            <AlertTriangle size={14} className="text-amber-400 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-sm text-amber-300 font-semibold">Ollama not running</p>
              <p className="text-xs text-gray-300 mt-0.5">Install Ollama to enable MCQ generation from your PDFs.</p>
              <button onClick={() => navigate('/rag-setup')} className="mt-1.5 text-xs text-amber-300 underline underline-offset-2">Open RAG Setup →</button>
            </div>
          </div>
        )}

        {/* Question count picker (only if there are PDFs) */}
        {pdfs.length > 0 && ragOk && (
          <div className="bg-cockpit-card border border-cockpit-border rounded-xl p-3 flex items-center justify-between">
            <span className="text-sm text-gray-300">Questions per practice</span>
            <div className="flex gap-1">
              {[5, 10, 15, 20].map(n => (
                <button key={n} onClick={() => setQuestionCount(n)}
                  className={`w-9 h-8 rounded-md text-xs font-semibold transition-colors ${questionCount === n ? 'bg-amber-500 text-black' : 'bg-cockpit-panel border border-cockpit-border text-gray-400 hover:bg-white/10'}`}>
                  {n}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* PDF list */}
        {pdfs.length === 0 ? (
          <div className="text-center py-16">
            <VectorFullLogo className="mx-auto mb-4" />
            <p className="text-sm text-gray-400 font-medium">No PDFs uploaded yet</p>
            <p className="text-xs text-gray-600 mt-1 mb-5">Upload your study PDF above to start practicing</p>
          </div>
        ) : (
          pdfs.map((pdf, idx) => {
            const s = pdf.indexStatus || { status: 'not_indexed' };
            const isIndexing = s.status === 'indexing';
            const isIndexed = s.status === 'completed';
            const isFailed = s.status === 'failed';
            const progress = s.total_chunks > 0 ? Math.round((s.indexed_chunks / s.total_chunks) * 100) : 0;
            const busy = generatingFor === pdf.id;

            return (
              <div key={pdf.id}>
                <div className="group rounded-xl px-3 py-4 hover:bg-white/5 transition-colors">
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-lg shrink-0">
                      <FileText size={20} className="text-white/45 group-hover:text-white/75 transition-colors" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-base font-semibold truncate">{pdf.originalName}</p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {pdf.totalPages || '?'} pages · {fmtSize(pdf.size)}
                        {pdf.moduleId && ` · ${pdf.moduleId}`}
                      </p>

                      {/* Status badge */}
                      <div className="mt-1.5">
                        {isIndexed && (
                          <span className="inline-flex items-center gap-1 text-xs text-green-400">
                            <CheckCircle2 size={10} /> Ready · {s.total_chunks} chunks
                          </span>
                        )}
                        {isIndexing && (
                          <span className="inline-flex items-center gap-1 text-xs text-gray-300">
                            <Loader2 size={10} className="animate-spin" /> Indexing {progress}%
                          </span>
                        )}
                        {isFailed && (
                          <span className="inline-flex items-center gap-1 text-xs text-red-400">
                            <AlertTriangle size={10} /> Failed
                          </span>
                        )}
                        {s.status === 'not_indexed' && (
                          <span className="inline-flex items-center gap-1 text-xs text-gray-500">
                            <Clock size={10} /> Not indexed
                          </span>
                        )}
                      </div>

                      {/* Progress bar while indexing */}
                      {isIndexing && (
                        <div className="w-full bg-white/10 rounded-full h-1.5 mt-1.5">
                          <div className="bg-amber-400 h-1.5 rounded-full transition-all" style={{ width: `${progress}%` }} />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="flex gap-2 mt-4">
                    <button
                      type="button"
                      onClick={() => openPdf(pdf.id)}
                      className="flex-1 py-2.5 bg-cockpit-card border border-cockpit-border rounded-lg text-xs font-semibold text-gray-200 hover:bg-white/10 transition-colors flex items-center justify-center gap-1">
                      <Eye size={12} /> Read
                    </button>

                    {isIndexed && ragOk && (
                      <button onClick={() => generateMcqs(pdf)} disabled={busy}
                        className="flex-1 py-2.5 bg-amber-500 text-black rounded-lg text-xs font-semibold hover:bg-amber-400 transition-colors flex items-center justify-center gap-1 disabled:opacity-50">
                        {busy ? <Loader2 size={12} className="animate-spin" /> : <Brain size={12} />}
                        {busy ? 'Creating...' : `Practice (${questionCount} Qs)`}
                      </button>
                    )}

                    {!isIndexed && !isIndexing && ragOk && (
                      <button onClick={() => reindex(pdf.id)}
                        className="flex-1 py-2.5 bg-amber-500/20 text-amber-300 rounded-lg text-xs font-semibold hover:bg-amber-500/30 transition-colors flex items-center justify-center gap-1">
                        <Sparkles size={12} /> Index for Practice
                      </button>
                    )}

                    <button onClick={() => deletePdf(pdf.id)}
                      className="p-2 rounded-lg text-white/35 hover:text-red-400 hover:bg-white/5 transition-colors">
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
                {idx < pdfs.length - 1 && <div className="mx-4 border-t border-white/10" />}
              </div>
            );
          })
        )}

        {/* Tip */}
        <div className="pt-2">
          <p className="text-xs text-gray-400 leading-relaxed">
            <strong className="text-gray-200">How it works:</strong> Upload a PDF → it's indexed locally (text split into searchable chunks) → generate MCQs based on actual content in your PDF → practice like a real exam. Everything stays on your machine.
          </p>
        </div>
      </div>
    </div>
  );
}

function VectorFullLogo({ className = '' }) {
  return (
    <div className={`inline-flex items-center gap-3 rounded-2xl bg-cockpit-card border border-cockpit-border px-4 py-2.5 ${className}`}>
      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-cockpit-panel border border-cockpit-border text-white">
        <svg width="24" height="21" viewBox="0 0 28 25" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <path d="M2.74273 10.4703H0.746094L6.50912 24.4928H8.27887C8.27887 24.4928 9.01775 17.104 14.2688 10.4703C20.7579 2.27257 27.7461 0.492798 27.7461 0.492798C27.7461 0.492798 19.578 1.89505 13.3612 8.31302C9.21444 12.0094 6.50912 19.4231 6.50912 19.4231L2.74273 10.4703Z" stroke="currentColor" />
        </svg>
      </span>
      <span className="text-xl font-extrabold tracking-tight text-white">Vector</span>
    </div>
  );
}
