import { useState, useEffect } from 'react';
import { Upload, FileText, Download, Trash2, Search, Loader2, FolderOpen, Bookmark, Layers, BookOpen, Tag, CheckCircle2 } from 'lucide-react';

const API = '/api';

export default function Library() {
  const [pdfs, setPdfs] = useState([]);
  const [savedCards, setSavedCards] = useState([]);
  const [mergeGroups, setMergeGroups] = useState([]);
  const [mergedPdfs, setMergedPdfs] = useState([]);
  const [modules, setModules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [merging, setMerging] = useState(null);
  const [uploadResult, setUploadResult] = useState(null);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState('study');
  const [uploadModule, setUploadModule] = useState('');
  const [retagging, setRetagging] = useState(null);

  const fetchAll = () => {
    setLoading(true);
    Promise.all([
      fetch(`${API}/pdfs`).then(r => r.json()).catch(() => []),
      fetch(`${API}/user/saved`).then(r => r.json()).catch(() => []),
      fetch(`${API}/pdf-merge/groups`).then(r => r.json()).catch(() => ({ mergeableGroups: [], mergedPdfs: [] })),
      fetch(`${API}/pdf-merge/modules`).then(r => r.json()).catch(() => []),
    ]).then(([p, sv, mg, mods]) => {
      setPdfs(Array.isArray(p) ? p : []);
      setSavedCards(Array.isArray(sv) ? sv : []);
      setMergeGroups(Array.isArray(mg?.mergeableGroups) ? mg.mergeableGroups : []);
      setMergedPdfs(Array.isArray(mg?.mergedPdfs) ? mg.mergedPdfs : []);
      setModules(Array.isArray(mods) ? mods : []);
    }).finally(() => {
      setLoading(false);
    });
  };

  useEffect(fetchAll, []);

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!uploadModule) { alert('Please select a Module first!'); e.target.value = ''; return; }
    setUploading(true);
    const formData = new FormData();
    formData.append('pdf', file);
    formData.append('topic', file.name.replace('.pdf', ''));
    formData.append('moduleId', uploadModule);
    const modInfo = modules.find(m => m.id === uploadModule);
    formData.append('subject', modInfo ? modInfo.short : 'General');
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 120000); // 2 min timeout
      const res = await fetch(`${API}/pdfs/upload`, { method: 'POST', body: formData, signal: controller.signal });
      clearTimeout(timeoutId);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Server error: ${res.status}`);
      }
      const data = await res.json();
      const compInfo = data.compression
        ? ` Compressed: ${(data.compression.originalSize/1024/1024).toFixed(1)}MB → ${(data.compression.compressedSize/1024/1024).toFixed(1)}MB (${data.compression.savedPercent}% saved)`
        : '';
      if (data.cardsGenerated > 0) {
        setUploadResult(`Uploaded! ${data.cardsGenerated} study cards created for your Feed.${compInfo}`);
      } else {
        setUploadResult(`Uploaded! PDF saved.${compInfo}`);
      }
      setTimeout(() => setUploadResult(null), 8000);
      fetchAll();
    } catch (e) {
      if (e.name === 'AbortError') {
        alert('Upload timed out. The PDF may be too large. Try a smaller file.');
      } else {
        alert('Upload failed: ' + (e.message || 'Unknown error'));
      }
    }
    setUploading(false);
    e.target.value = '';
  };

  const handleMerge = async (moduleId) => {
    setMerging(moduleId);
    try {
      const res = await fetch(`${API}/pdf-merge/combine`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ moduleId }),
      });
      const data = await res.json();
      if (data.success) {
        alert(`Combined ${data.originalCount} PDFs into 1! (${data.totalPages} pages)`);
        fetchAll();
      } else { alert(data.error); }
    } catch (e) { alert('Merge failed'); }
    setMerging(null);
  };

  const retagPdf = async (pdfId, moduleId) => {
    await fetch(`${API}/pdf-merge/retag`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pdfId, moduleId }),
    });
    setRetagging(null);
    fetchAll();
  };

  const updateProgress = async (pdfId, progress) => {
    await fetch(`${API}/pdf-merge/progress`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pdfId, progress }),
    });
    fetchAll();
  };

  const deletePdf = async (id) => {
    if (!confirm('Delete this PDF?')) return;
    await fetch(`${API}/pdfs/${id}`, { method: 'DELETE' });
    fetchAll();
  };

  const fmtSize = (b) => b < 1024 * 1024 ? (b / 1024).toFixed(0) + ' KB' : (b / (1024 * 1024)).toFixed(1) + ' MB';

  const unmergedPdfs = pdfs.filter(p => !p.isMerged);
  const mergedPdfsList = pdfs.filter(p => p.isMerged);

  return (
    <div className="pb-20">
      <div className="sticky top-0 z-40 bg-cockpit-dark/95 backdrop-blur-lg px-4 py-3 border-b border-cockpit-border lg:hidden">
        <h1 className="text-xl font-bold mb-3">Library</h1>

        {/* Upload with Module selector */}
        <div className="bg-cockpit-card rounded-xl p-3 border border-cockpit-border mb-3">
          <p className="text-xs text-gray-400 mb-2 font-medium">Upload PDF - Select Module First</p>
          <div className="flex gap-2">
            <select value={uploadModule} onChange={e => setUploadModule(e.target.value)}
              className="flex-1 px-3 py-2 bg-cockpit-panel border border-gray-700 rounded-lg text-xs outline-none">
              <option value="">Select Module...</option>
              {modules.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
            <label className={`flex items-center gap-1.5 px-3 py-2 bg-aviation-600 rounded-lg text-xs font-semibold cursor-pointer shrink-0 ${uploading || !uploadModule ? 'opacity-50' : ''}`}>
              {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
              {uploading ? '...' : 'Upload'}
              <input type="file" accept=".pdf" onChange={handleUpload} className="hidden" disabled={uploading || !uploadModule} />
            </label>
          </div>
        </div>

        {/* Upload Success Banner */}
        {uploadResult && (
          <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-3 mb-3 flex items-center gap-2">
            <CheckCircle2 size={16} className="text-green-400 shrink-0" />
            <p className="text-xs text-green-400 font-medium">{uploadResult}</p>
          </div>
        )}

        {/* Search */}
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input type="text" value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search..." className="w-full pl-9 pr-4 py-2.5 bg-cockpit-card border border-cockpit-border rounded-xl text-sm outline-none" />
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mt-3">
          <TabBtn active={tab === 'study'} onClick={() => setTab('study')} label={`Study (${mergedPdfsList.length})`} />
          <TabBtn active={tab === 'merge'} onClick={() => setTab('merge')} label={`Merge (${mergeGroups.length})`} />
          <TabBtn active={tab === 'all'} onClick={() => setTab('all')} label={`All (${unmergedPdfs.length})`} />
        </div>
      </div>

      <div className="p-4 space-y-3">
        {loading ? (
          <div className="text-center py-12"><Loader2 size={24} className="animate-spin mx-auto text-aviation-400" /></div>

        ) : tab === 'study' ? (
          /* ===== STUDY PDFs (per module, merged) ===== */
          mergedPdfsList.length === 0 ? (
            <EmptyState icon={BookOpen} title="No combined study PDFs yet"
              desc="Upload PDFs for the same module, then go to 'Merge' tab to combine them into one study PDF per module." />
          ) : mergedPdfsList.map(pdf => (
            <div key={pdf.id} className="bg-cockpit-card rounded-2xl border border-cockpit-border overflow-hidden">
              <div className="p-4">
                <div className="flex items-start gap-3">
                  <div className="bg-gradient-to-br from-aviation-500 to-cockpit-glow p-2.5 rounded-xl">
                    <BookOpen size={22} className="text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-bold">{pdf.originalName?.replace(' - Combined', '').replace(/\(\d+ PDFs\)\.pdf/, '')}</h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {pdf.sourceCount} PDFs &middot; {pdf.totalPages} pages &middot; {fmtSize(pdf.size)}
                    </p>
                  </div>
                  <a href={`${API}/pdfs/${pdf.id}/download`}
                    className="px-3 py-1.5 bg-aviation-600 rounded-lg text-xs font-semibold hover:bg-aviation-500 flex items-center gap-1">
                    <Download size={12} /> Open
                  </a>
                </div>

                {/* Source files */}
                {pdf.sourceNames && pdf.sourceNames.length > 0 && (
                  <div className="mt-3 space-y-1">
                    <p className="text-[10px] text-gray-500 uppercase font-bold">Contains:</p>
                    {pdf.sourceNames.map((name, i) => (
                      <p key={i} className="text-[10px] text-gray-400 flex items-center gap-1.5 truncate">
                        <FileText size={10} className="text-gray-600 shrink-0" /> {name}
                      </p>
                    ))}
                  </div>
                )}

                {/* Reading Progress */}
                <div className="mt-4">
                  <div className="flex items-center justify-between mb-1.5">
                    <p className="text-xs font-medium text-gray-400">Reading Progress</p>
                    <p className="text-xs font-bold text-aviation-300">{pdf.readingProgress || 0}%</p>
                  </div>
                  <div className="w-full bg-cockpit-panel rounded-full h-2.5">
                    <div className={`h-2.5 rounded-full transition-all ${
                      (pdf.readingProgress || 0) >= 80 ? 'bg-green-500' :
                      (pdf.readingProgress || 0) >= 40 ? 'bg-yellow-500' : 'bg-aviation-500'
                    }`} style={{ width: `${pdf.readingProgress || 0}%` }} />
                  </div>
                  <div className="flex gap-1.5 mt-2">
                    {[0, 25, 50, 75, 100].map(val => (
                      <button key={val} onClick={() => updateProgress(pdf.id, val)}
                        className={`flex-1 py-1.5 rounded-lg text-[10px] font-semibold ${
                          (pdf.readingProgress || 0) >= val ? 'bg-aviation-600/30 text-aviation-200' : 'bg-cockpit-panel text-gray-500'
                        }`}>{val}%</button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="border-t border-cockpit-border px-4 py-2 flex justify-end">
                <button onClick={() => deletePdf(pdf.id)} className="text-xs text-gray-500 hover:text-red-400 flex items-center gap-1">
                  <Trash2 size={12} /> Remove
                </button>
              </div>
            </div>
          ))

        ) : tab === 'merge' ? (
          /* ===== MERGE TAB - grouped by module ===== */
          mergeGroups.length === 0 ? (
            <EmptyState icon={Layers} title="No modules ready to merge"
              desc={unmergedPdfs.length > 0
                ? "Your PDFs need module tags. Go to 'All' tab to tag them, or upload new PDFs with a module selected."
                : "Upload 2+ PDFs for the same module to merge them."} />
          ) : mergeGroups.map(group => (
            <div key={group.moduleId} className="bg-cockpit-card rounded-xl border border-cockpit-border p-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-sm font-bold">{group.moduleName}</h3>
                  <p className="text-xs text-gray-500">{group.pdfs.length} PDFs &middot; {fmtSize(group.totalSize)}</p>
                </div>
                <button onClick={() => handleMerge(group.moduleId)} disabled={merging === group.moduleId}
                  className="flex items-center gap-1.5 px-3 py-2 bg-purple-600 rounded-lg text-xs font-semibold disabled:opacity-50">
                  {merging === group.moduleId ? <Loader2 size={14} className="animate-spin" /> : <Layers size={14} />}
                  Combine
                </button>
              </div>
              <div className="space-y-1.5">
                {group.pdfs.map(pdf => (
                  <div key={pdf.id} className="flex items-center gap-2 bg-cockpit-panel/50 rounded-lg px-3 py-2">
                    <FileText size={14} className="text-red-400 shrink-0" />
                    <span className="text-xs truncate flex-1">{pdf.name}</span>
                    <span className="text-[10px] text-gray-500">{fmtSize(pdf.size)}</span>
                  </div>
                ))}
              </div>
            </div>
          ))

        ) : (
          /* ===== ALL UNMERGED PDFs with retag option ===== */
          unmergedPdfs.length === 0 ? (
            <EmptyState icon={FolderOpen} title="No individual PDFs"
              desc="All PDFs have been merged. Upload new ones to see them here." />
          ) : unmergedPdfs.map(pdf => (
            <div key={pdf.id} className="bg-cockpit-card rounded-xl border border-cockpit-border overflow-hidden">
              <div className="flex items-center gap-3 p-3">
                <div className="bg-red-500/10 p-2 rounded-lg"><FileText size={18} className="text-red-400" /></div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{pdf.originalName}</p>
                  <p className="text-xs text-gray-500">
                    {pdf.moduleId ? modules.find(m => m.id === pdf.moduleId)?.short || pdf.moduleId : 'No module'} &middot; {fmtSize(pdf.size)}
                  </p>
                </div>
                <a href={`${API}/pdfs/${pdf.id}/download`} className="p-2 text-gray-400 hover:text-white"><Download size={14} /></a>
                <button onClick={() => deletePdf(pdf.id)} className="p-2 text-gray-400 hover:text-red-400"><Trash2 size={14} /></button>
              </div>

              {/* Retag module */}
              <div className="border-t border-cockpit-border px-3 py-2 flex items-center gap-2">
                <Tag size={12} className="text-gray-500 shrink-0" />
                {retagging === pdf.id ? (
                  <select onChange={e => { if (e.target.value) retagPdf(pdf.id, e.target.value); }}
                    className="flex-1 px-2 py-1 bg-cockpit-panel rounded text-xs outline-none" autoFocus>
                    <option value="">Select module...</option>
                    {modules.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
                  </select>
                ) : (
                  <button onClick={() => setRetagging(pdf.id)}
                    className="text-xs text-aviation-300 hover:text-aviation-200">
                    {pdf.moduleId && pdf.moduleId !== 'general' ? 'Change module' : 'Assign module'}
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function TabBtn({ active, onClick, label }) {
  return (
    <button onClick={onClick}
      className={`flex-1 py-2 rounded-lg text-[10px] font-semibold ${active ? 'bg-aviation-600' : 'bg-cockpit-panel text-gray-400'}`}>
      {label}
    </button>
  );
}

function EmptyState({ icon: Icon, title, desc }) {
  return (
    <div className="text-center py-16">
      <Icon size={40} className="mx-auto mb-3 text-gray-700" />
      <p className="text-sm text-gray-400 font-medium">{title}</p>
      <p className="text-xs text-gray-600 mt-1 px-6">{desc}</p>
    </div>
  );
}
