import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Upload, Loader2, FileText, Brain, Trash2, Eye,
  CheckCircle2, AlertTriangle, BookOpen, RefreshCw, Sparkles,
  Clock
} from 'lucide-react';

const API = '/api';

export default function MyPdfs() {
  const navigate = useNavigate();
  const fileRef = useRef(null);
  const [pdfs, setPdfs] = useState([]);
  const [modules, setModules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploadModule, setUploadModule] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState('');
  const [error, setError] = useState('');
  const [generatingFor, setGeneratingFor] = useState(null);
  const [ragOk, setRagOk] = useState(false);
  const [questionCount, setQuestionCount] = useState(5);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [pdfList, mods, health] = await Promise.all([
        fetch(`${API}/pdfs`).then(r => r.json()).catch(() => []),
        fetch(`${API}/pdf-merge/modules`).then(r => r.json()).catch(() => []),
        fetch(`${API}/rag/health`).then(r => r.json()).catch(() => ({ ollama: { ok: false } })),
      ]);

      // Get indexing status for each PDF
      const withStatus = await Promise.all(
        pdfList.map(async p => {
          const s = await fetch(`${API}/rag/status/${p.id}`).then(r => r.json()).catch(() => ({ status: 'not_indexed' }));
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

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      setError('File too large (max 50MB)');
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
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 180000);
      const res = await fetch(`${API}/pdfs/upload`, {
        method: 'POST', body: formData, signal: controller.signal,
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
      const res = await fetch(`${API}/rag/mcqs-from-pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
    if (!confirm('Delete this PDF and all its indexed data?')) return;
    try {
      await fetch(`${API}/rag/index/${id}`, { method: 'DELETE' }).catch(() => {});
      await fetch(`${API}/pdfs/${id}`, { method: 'DELETE' });
      fetchAll();
    } catch (e) {
      setError('Delete failed');
    }
  };

  const reindex = async (id) => {
    setError('');
    try {
      const res = await fetch(`${API}/rag/index/${id}`, { method: 'POST' });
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

  if (loading) return <div className="flex items-center justify-center h-screen"><Loader2 size={24} className="animate-spin text-aviation-400" /></div>;

  return (
    <div className="pb-20">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-cockpit-dark/95 backdrop-blur-lg px-4 py-3 border-b border-cockpit-border">
        <div className="flex items-center gap-3 mb-3">
          <button onClick={() => navigate(-1)}><ArrowLeft size={20} /></button>
          <div className="flex-1">
            <h1 className="text-lg font-bold flex items-center gap-2">
              <BookOpen size={18} className="text-cockpit-glow" /> My PDFs
            </h1>
            <p className="text-[10px] text-gray-500">
              {pdfs.length} PDF{pdfs.length !== 1 ? 's' : ''} · Upload & practice
            </p>
          </div>
          <button onClick={fetchAll} className="p-2 text-gray-400 hover:text-white"><RefreshCw size={14} /></button>
        </div>

        {/* Upload section */}
        <div className="bg-cockpit-card rounded-xl border border-cockpit-border p-3">
          <p className="text-[10px] text-gray-400 mb-2 font-medium">Upload your PDF to practice from it</p>
          <div className="flex gap-2">
            <select value={uploadModule} onChange={e => setUploadModule(e.target.value)}
              className="flex-1 px-3 py-2 bg-cockpit-panel border border-gray-700 rounded-lg text-xs outline-none">
              <option value="">Tag module (optional)</option>
              {modules.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
            <label className={`flex items-center gap-1.5 px-3 py-2 bg-aviation-600 rounded-lg text-xs font-semibold cursor-pointer shrink-0 ${uploading ? 'opacity-50' : 'hover:bg-aviation-500'}`}>
              {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
              {uploading ? 'Uploading...' : 'Upload PDF'}
              <input ref={fileRef} type="file" accept=".pdf" onChange={handleUpload} className="hidden" disabled={uploading} />
            </label>
          </div>
        </div>
      </div>

      <div className="p-4 space-y-3">
        {/* Messages */}
        {uploadMsg && (
          <div className="bg-green-500/10 rounded-xl border border-green-500/30 p-3 flex items-start gap-2">
            <CheckCircle2 size={14} className="text-green-400 shrink-0 mt-0.5" />
            <p className="text-xs text-green-400">{uploadMsg}</p>
          </div>
        )}
        {error && (
          <div className="bg-red-500/10 rounded-xl border border-red-500/30 p-3 flex items-start gap-2">
            <AlertTriangle size={14} className="text-red-400 shrink-0 mt-0.5" />
            <p className="text-xs text-red-400">{error}</p>
          </div>
        )}

        {!ragOk && pdfs.length > 0 && (
          <div className="bg-amber-500/10 rounded-xl border border-amber-500/30 p-3 flex items-start gap-2">
            <AlertTriangle size={14} className="text-amber-400 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-xs text-amber-400 font-semibold">Ollama not running</p>
              <p className="text-[10px] text-gray-400 mt-0.5">Install Ollama to enable MCQ generation from your PDFs.</p>
              <button onClick={() => navigate('/rag-setup')} className="mt-2 text-[10px] text-aviation-300 underline">Open RAG Setup →</button>
            </div>
          </div>
        )}

        {/* Question count picker (only if there are PDFs) */}
        {pdfs.length > 0 && ragOk && (
          <div className="bg-cockpit-card rounded-xl border border-cockpit-border p-3 flex items-center justify-between">
            <span className="text-xs text-gray-400">Questions per practice</span>
            <div className="flex gap-1">
              {[5, 10, 15, 20].map(n => (
                <button key={n} onClick={() => setQuestionCount(n)}
                  className={`w-8 h-7 rounded text-xs font-semibold ${questionCount === n ? 'bg-aviation-600 text-white' : 'bg-cockpit-panel text-gray-400'}`}>
                  {n}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* PDF list */}
        {pdfs.length === 0 ? (
          <div className="text-center py-16">
            <FileText size={48} className="mx-auto mb-3 text-gray-700" />
            <p className="text-sm text-gray-400 font-medium">No PDFs uploaded yet</p>
            <p className="text-xs text-gray-600 mt-1 mb-5">Upload your study PDF above to start practicing</p>
          </div>
        ) : (
          pdfs.map(pdf => {
            const s = pdf.indexStatus || { status: 'not_indexed' };
            const isIndexing = s.status === 'indexing';
            const isIndexed = s.status === 'completed';
            const isFailed = s.status === 'failed';
            const progress = s.total_chunks > 0 ? Math.round((s.indexed_chunks / s.total_chunks) * 100) : 0;
            const busy = generatingFor === pdf.id;

            return (
              <div key={pdf.id} className="bg-cockpit-card rounded-xl border border-cockpit-border overflow-hidden">
                <div className="p-3">
                  <div className="flex items-start gap-3">
                    <div className="bg-red-500/10 p-2 rounded-lg shrink-0">
                      <FileText size={20} className="text-red-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate">{pdf.originalName}</p>
                      <p className="text-[10px] text-gray-500">
                        {pdf.totalPages || '?'} pages · {fmtSize(pdf.size)}
                        {pdf.moduleId && ` · ${pdf.moduleId}`}
                      </p>

                      {/* Status badge */}
                      <div className="mt-1.5">
                        {isIndexed && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-green-400">
                            <CheckCircle2 size={10} /> Ready · {s.total_chunks} chunks
                          </span>
                        )}
                        {isIndexing && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-aviation-300">
                            <Loader2 size={10} className="animate-spin" /> Indexing {progress}%
                          </span>
                        )}
                        {isFailed && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-red-400">
                            <AlertTriangle size={10} /> Failed
                          </span>
                        )}
                        {s.status === 'not_indexed' && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-gray-500">
                            <Clock size={10} /> Not indexed
                          </span>
                        )}
                      </div>

                      {/* Progress bar while indexing */}
                      {isIndexing && (
                        <div className="w-full bg-cockpit-panel rounded-full h-1 mt-1.5">
                          <div className="bg-aviation-500 h-1 rounded-full transition-all" style={{ width: `${progress}%` }} />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="flex gap-2 mt-3">
                    <a href={`${API}/pdfs/${pdf.id}/download`} target="_blank" rel="noopener noreferrer"
                      className="flex-1 py-2 bg-cockpit-panel rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1">
                      <Eye size={12} /> Read
                    </a>

                    {isIndexed && ragOk && (
                      <button onClick={() => generateMcqs(pdf)} disabled={busy}
                        className="flex-1 py-2 bg-aviation-600 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 disabled:opacity-50">
                        {busy ? <Loader2 size={12} className="animate-spin" /> : <Brain size={12} />}
                        {busy ? 'Creating...' : `Practice (${questionCount} Qs)`}
                      </button>
                    )}

                    {!isIndexed && !isIndexing && ragOk && (
                      <button onClick={() => reindex(pdf.id)}
                        className="flex-1 py-2 bg-aviation-600/20 text-aviation-300 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1">
                        <Sparkles size={12} /> Index for Practice
                      </button>
                    )}

                    <button onClick={() => deletePdf(pdf.id)}
                      className="p-2 bg-red-500/10 text-red-400 rounded-lg">
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}

        {/* Tip */}
        <div className="bg-aviation-500/5 rounded-xl border border-aviation-500/20 p-3">
          <p className="text-[10px] text-gray-400 leading-relaxed">
            <strong className="text-aviation-300">How it works:</strong> Upload a PDF → it's indexed locally (text split into searchable chunks) → generate MCQs based on actual content in your PDF → practice like a real exam. Everything stays on your machine.
          </p>
        </div>
      </div>
    </div>
  );
}
