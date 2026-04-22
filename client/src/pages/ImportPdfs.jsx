import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Loader2, Search, Download, CheckCircle2, AlertTriangle,
  FileText, Globe, Package, ExternalLink, ChevronDown, Tag
} from 'lucide-react';

const API = '/api';

function SelectMenu({ value, onChange, placeholder, options, icon: Icon = Tag, disabled = false, size = 'sm' }) {
  const wrapRef = useRef(null);
  const [open, setOpen] = useState(false);
  const selected = options.find(o => String(o.value) === String(value));
  const btnClass = size === 'sm'
    ? 'px-3 py-2 text-xs rounded-lg'
    : 'px-4 py-3 text-base rounded-lg';

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      const el = wrapRef.current;
      if (!el) return;
      if (el.contains(e.target)) return;
      setOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [open]);

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  return (
    <div ref={wrapRef} className="relative w-full min-w-0">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(v => !v)}
        className={`w-full min-w-0 bg-cockpit-panel border border-gray-700 outline-none flex items-center justify-between gap-2 ${btnClass} ${
          disabled ? 'opacity-50' : ''
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <Icon size={size === 'sm' ? 14 : 16} className="text-gray-500 shrink-0" />
          <span className={`truncate ${selected ? 'text-gray-200' : 'text-gray-500'}`}>
            {selected ? selected.label : (placeholder || 'Select...')}
          </span>
        </span>
        <ChevronDown size={size === 'sm' ? 16 : 18} className={`text-gray-500 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      <div className={`absolute left-0 right-0 mt-2 rounded-xl border border-cockpit-border bg-cockpit-card/95 backdrop-blur-xl overflow-hidden ${open ? 'block' : 'hidden'}`}>
        <div className="max-h-56 overflow-y-auto">
          {options.map((o, idx) => (
            <button
              key={`${o.value}-${idx}`}
              type="button"
              onClick={() => { onChange(o.value); setOpen(false); }}
              className={`w-full text-left px-3 py-2 hover:bg-[rgb(var(--overlay)/0.06)] ${
                String(o.value) === String(value) ? 'bg-[rgb(var(--overlay)/0.05)]' : ''
              }`}
              title={o.label}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-semibold text-gray-200 leading-snug whitespace-normal break-words">{o.label}</p>
                {!!o.meta && <span className="text-[10px] text-gray-500 shrink-0">{o.meta}</span>}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function ImportPdfs() {
  const navigate = useNavigate();
  const [modules, setModules] = useState([]);
  const [url, setUrl] = useState('');
  const [moduleId, setModuleId] = useState('');
  const [subject, setSubject] = useState('');
  const [autoIndex, setAutoIndex] = useState(false);

  const [scanning, setScanning] = useState(false);
  const [scanResults, setScanResults] = useState(null);
  const [selectedPdfs, setSelectedPdfs] = useState(new Set());

  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`${API}/pdf-merge/modules`).then(r => r.json()).then(setModules).catch(() => {});
  }, []);

  const scan = async () => {
    if (!url.trim()) return;
    setScanning(true);
    setError('');
    setScanResults(null);
    setSelectedPdfs(new Set());
    try {
      const res = await fetch(`${API}/external-pdfs/scan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim() }),
      });
      const data = await res.json();
      if (data.error) setError(data.error);
      else {
        setScanResults(data);
        // Select all by default
        setSelectedPdfs(new Set(data.pdfLinks.map((_, i) => i)));
      }
    } catch (e) {
      setError('Failed to scan: ' + e.message);
    }
    setScanning(false);
  };

  const toggle = (idx) => {
    const next = new Set(selectedPdfs);
    if (next.has(idx)) next.delete(idx);
    else next.add(idx);
    setSelectedPdfs(next);
  };

  const selectAll = () => {
    if (scanResults) setSelectedPdfs(new Set(scanResults.pdfLinks.map((_, i) => i)));
  };
  const selectNone = () => setSelectedPdfs(new Set());

  const importPdfs = async () => {
    if (selectedPdfs.size === 0) return;
    const urls = Array.from(selectedPdfs).map(i => scanResults.pdfLinks[i].url);

    setImporting(true);
    setError('');
    setImportResult(null);
    try {
      const res = await fetch(`${API}/external-pdfs/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urls, moduleId, subject, autoIndex, addToFeed: true }),
      });
      const data = await res.json();
      if (data.error) setError(data.error);
      else setImportResult(data);
    } catch (e) {
      setError('Import failed: ' + e.message);
    }
    setImporting(false);
  };

  const reset = () => {
    setUrl(''); setScanResults(null); setSelectedPdfs(new Set());
    setImportResult(null); setError('');
  };

  return (
    <div className="pb-20">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-cockpit-dark/95 backdrop-blur-lg px-4 py-3 border-b border-cockpit-border">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)}><ArrowLeft size={20} /></button>
          <div>
            <h1 className="text-lg font-bold flex items-center gap-2">
              <Globe size={18} className="text-cockpit-glow" /> Import PDFs from URL
            </h1>
            <p className="text-[10px] text-gray-500">Paste a webpage link — auto-scrape PDFs</p>
          </div>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Success banner */}
        {importResult && (
          <div className="bg-green-500/10 rounded-xl border border-green-500/30 p-4">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle2 size={16} className="text-green-400" />
              <h3 className="text-sm font-bold text-green-400">Import Complete</h3>
            </div>
            <p className="text-xs text-gray-300">
              Imported <strong>{importResult.imported}</strong> PDFs to your Feed
              {importResult.failed > 0 && <span className="text-red-400"> · {importResult.failed} failed</span>}
            </p>
            <div className="flex gap-2 mt-3">
              <button onClick={() => navigate('/app')} className="flex-1 py-2 bg-aviation-600 rounded-lg text-xs font-semibold">
                View in Feed
              </button>
              <button onClick={reset} className="flex-1 py-2 bg-cockpit-panel rounded-lg text-xs font-semibold">
                Import More
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="bg-red-500/10 rounded-xl border border-red-500/30 p-3 flex items-center gap-2">
            <AlertTriangle size={14} className="text-red-400 shrink-0" />
            <p className="text-xs text-red-400">{error}</p>
          </div>
        )}

        {/* Step 1: URL input */}
        {!importResult && (
          <div className="bg-cockpit-card rounded-xl border border-cockpit-border p-4 space-y-3">
            <h3 className="text-sm font-bold">Step 1 · Source URL</h3>

            <div>
              <label className="text-[10px] text-gray-400 mb-1 block">Website URL (page that lists PDFs)</label>
              <input type="url" value={url} onChange={e => setUrl(e.target.value)}
                placeholder="https://example.com/notes"
                className="w-full px-3 py-2.5 bg-cockpit-panel border border-gray-700 rounded-lg text-xs outline-none font-mono" />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <SelectMenu
                value={moduleId}
                onChange={setModuleId}
                placeholder="No module"
                options={[
                  { value: '', label: 'No module' },
                  ...modules.map(m => ({ value: m.id, label: m.label, meta: m.short || '' })),
                ]}
                icon={Package}
                size="sm"
              />
              <input type="text" value={subject} onChange={e => setSubject(e.target.value)}
                placeholder="Subject tag (optional)"
                className="px-3 py-2 bg-cockpit-panel border border-gray-700 rounded-lg text-xs outline-none" />
            </div>

            <label className="flex items-center gap-2 text-xs text-gray-400">
              <input type="checkbox" checked={autoIndex} onChange={e => setAutoIndex(e.target.checked)}
                className="accent-aviation-500" />
              Auto-index for RAG chat (takes longer, enables AI Q&A)
            </label>

            <button onClick={scan} disabled={scanning || !url.trim()}
              className="w-full py-2.5 bg-aviation-600 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50">
              {scanning ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
              {scanning ? 'Scanning webpage for PDF links...' : 'Scan for PDFs'}
            </button>
          </div>
        )}

        {/* Step 2: PDF selection */}
        {scanResults && !importResult && (
          <div className="bg-cockpit-card rounded-xl border border-cockpit-border p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">
                Step 2 · Found {scanResults.count} PDF{scanResults.count !== 1 ? 's' : ''}
              </h3>
              {scanResults.count > 0 && (
                <div className="flex gap-2">
                  <button onClick={selectAll} className="text-[10px] text-aviation-300 hover:text-aviation-200">All</button>
                  <button onClick={selectNone} className="text-[10px] text-gray-500 hover:text-gray-300">None</button>
                </div>
              )}
            </div>

            {scanResults.count === 0 ? (
              <p className="text-xs text-gray-500 italic">No PDF links found on that page. Try a different URL.</p>
            ) : (
              <div className="max-h-80 overflow-y-auto space-y-1.5">
                {scanResults.pdfLinks.map((link, i) => (
                  <label key={i}
                    className={`flex items-center gap-2 p-2.5 rounded-lg cursor-pointer ${selectedPdfs.has(i) ? 'bg-aviation-500/10 border border-aviation-500/30' : 'bg-cockpit-panel border border-gray-700 hover:border-gray-600'}`}>
                    <input type="checkbox" checked={selectedPdfs.has(i)} onChange={() => toggle(i)}
                      className="accent-aviation-500 shrink-0" />
                    <FileText size={14} className="text-aviation-300 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium truncate">{link.filename}</p>
                      <p className="text-[9px] text-gray-500 truncate">{link.url}</p>
                    </div>
                  </label>
                ))}
              </div>
            )}

            {selectedPdfs.size > 0 && (
              <button onClick={importPdfs} disabled={importing}
                className="w-full py-2.5 bg-green-600 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50">
                {importing ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                {importing ? `Downloading ${selectedPdfs.size} PDFs...` : `Import ${selectedPdfs.size} Selected PDF${selectedPdfs.size > 1 ? 's' : ''}`}
              </button>
            )}
          </div>
        )}

        {/* Info card */}
        {!importResult && (
          <div className="bg-aviation-500/5 rounded-xl border border-aviation-500/20 p-3">
            <p className="text-[10px] text-gray-400 leading-relaxed">
              <strong className="text-aviation-300">How it works:</strong> Paste a URL of a page that lists PDFs (like a notes page). The app scans the HTML for <code className="bg-cockpit-panel px-1 rounded">.pdf</code> links, downloads them to your local storage, and creates cards in your Feed. Everything stays on your machine.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
