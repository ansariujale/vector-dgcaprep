import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import {
  ArrowLeft, Loader2, BookOpen, Plus, Trash2, Brain, ChevronDown, ChevronUp,
  FileText, Sparkles, CheckCircle2, AlertTriangle, Tag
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

export default function StudyMaterials() {
  const navigate = useNavigate();
  const [materials, setMaterials] = useState([]);
  const [modules, setModules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const [generatingMcqs, setGeneratingMcqs] = useState(null);
  const [error, setError] = useState('');

  // Add material form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [matModule, setMatModule] = useState('');
  const [matTitle, setMatTitle] = useState('');
  const [matContent, setMatContent] = useState('');
  const [matType, setMatType] = useState('notes');
  const [saving, setSaving] = useState(false);

  const fetchAll = () => {
    setLoading(true);
    Promise.all([
      fetch(`${API}/study-materials`).then(r => r.json()).catch(() => []),
      fetch(`${API}/pdf-merge/modules`).then(r => r.json()).catch(() => []),
    ]).then(([mats, mods]) => {
      setMaterials(mats);
      setModules(mods);
      setLoading(false);
    });
  };

  useEffect(fetchAll, []);

  const saveMaterial = async () => {
    if (!matModule || !matTitle || !matContent) {
      setError('Module, title, and content are all required');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`${API}/study-materials`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ module_id: matModule, title: matTitle, content: matContent, type: matType }),
      });
      const data = await res.json();
      if (data.error) setError(data.error);
      else {
        setMatTitle(''); setMatContent(''); setMatModule('');
        setShowAddForm(false);
        fetchAll();
      }
    } catch (e) {
      setError('Failed to save. Is server running?');
    }
    setSaving(false);
  };

  const deleteMaterial = async (id) => {
    const ok = await window.vectorConfirm?.({
      title: 'Delete material?',
      message: 'Are you sure you want to delete this study material?',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;
    await fetch(`${API}/study-materials/${id}`, { method: 'DELETE' });
    fetchAll();
    window.vectorToast?.({ variant: 'success', title: 'Deleted', message: 'Study material deleted.' });
  };

  const generateMcqs = async (material) => {
    setGeneratingMcqs(material.id);
    setError('');
    try {
      const res = await fetch(`${API}/rag/mcqs-from-material`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ materialId: material.id, count: 5 }),
      });
      const data = await res.json();
      if (data.error) {
        setError(data.error);
        setGeneratingMcqs(null);
        return;
      }
      if (data.mcqs && data.mcqs.length > 0) {
        // Store generated MCQs in sessionStorage and navigate to Quiz
        sessionStorage.setItem('preloadedQuiz', JSON.stringify({
          mcqs: data.mcqs,
          topic: material.title,
          subject: material.module_id,
          source: 'material',
        }));
        navigate('/quiz?preloaded=true');
      } else {
        setError('No MCQs generated. Try a material with more content.');
      }
    } catch (e) {
      setError('Failed to generate MCQs. Is Ollama running?');
    }
    setGeneratingMcqs(null);
  };

  // Group materials by module
  const grouped = {};
  materials.forEach(m => {
    const mod = m.module_id || 'Uncategorized';
    if (!grouped[mod]) grouped[mod] = [];
    grouped[mod].push(m);
  });

  const getModuleLabel = (modId) => {
    const m = modules.find(mm => mm.id === modId);
    return m ? m.label : modId;
  };

  if (loading) return <div className="flex items-center justify-center h-screen"><Loader2 size={24} className="animate-spin text-aviation-400" /></div>;

  return (
    <div className="pb-20">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-cockpit-dark/95 backdrop-blur-lg px-4 py-3 border-b border-cockpit-border">
        <div className="flex items-center gap-3 mb-2">
          <button onClick={() => navigate(-1)}><ArrowLeft size={20} /></button>
          <div className="flex-1">
            <h1 className="text-lg font-bold flex items-center gap-2">
              <BookOpen size={18} className="text-cockpit-glow" /> Study Materials
            </h1>
            <p className="text-[10px] text-gray-500">{materials.length} materials · read or generate MCQs</p>
          </div>
          <button onClick={() => setShowAddForm(!showAddForm)}
            className="p-2 bg-aviation-600 rounded-lg" title="Add material">
            <Plus size={16} />
          </button>
        </div>
      </div>

      <div className="p-4 space-y-3">
        {/* Add form */}
        {showAddForm && (
          <div className="bg-cockpit-card rounded-xl border border-aviation-500/30 p-4 space-y-3">
            <h3 className="text-sm font-bold">Add Study Material</h3>
            <SelectMenu
              value={matModule}
              onChange={setMatModule}
              placeholder="Select Module *"
              options={[
                { value: '', label: 'Select Module *' },
                ...modules.map(m => ({ value: m.id, label: m.label, meta: m.short || '' })),
              ]}
              icon={BookOpen}
              size="sm"
            />
            <input type="text" value={matTitle} onChange={e => setMatTitle(e.target.value)}
              placeholder="Title (e.g., Ohm's Law Notes)"
              className="w-full px-3 py-2 bg-cockpit-panel border border-gray-700 rounded-lg text-xs outline-none" />
            <SelectMenu
              value={matType}
              onChange={setMatType}
              placeholder="Type"
              options={[
                { value: 'notes', label: 'Notes' },
                { value: 'summary', label: 'Summary' },
                { value: 'syllabus', label: 'Syllabus' },
                { value: 'cheatsheet', label: 'Cheat Sheet' },
              ]}
              icon={Tag}
              size="sm"
            />
            <textarea value={matContent} onChange={e => setMatContent(e.target.value)}
              placeholder="Paste your study content here (markdown supported)..."
              className="w-full px-3 py-2 bg-cockpit-panel border border-gray-700 rounded-lg text-xs outline-none resize-none h-40" />
            <div className="flex gap-2">
              <button onClick={saveMaterial} disabled={saving}
                className="flex-1 py-2.5 bg-aviation-600 rounded-lg text-xs font-semibold disabled:opacity-50 flex items-center justify-center gap-1.5">
                {saving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                Save
              </button>
              <button onClick={() => { setShowAddForm(false); setError(''); }}
                className="px-4 py-2.5 bg-cockpit-panel rounded-lg text-xs font-semibold">Cancel</button>
            </div>
          </div>
        )}

        {error && (
          <div className="bg-red-500/10 rounded-xl border border-red-500/30 p-3 flex items-center gap-2">
            <AlertTriangle size={14} className="text-red-400 shrink-0" />
            <p className="text-xs text-red-400">{error}</p>
          </div>
        )}

        {/* Materials list */}
        {materials.length === 0 ? (
          <div className="text-center py-12">
            <FileText size={40} className="mx-auto mb-3 text-gray-700" />
            <p className="text-sm text-gray-400 font-medium">No study materials yet</p>
            <p className="text-xs text-gray-600 mt-1 mb-4">Add notes, summaries, or cheat sheets to study & generate MCQs</p>
            <button onClick={() => setShowAddForm(true)}
              className="px-5 py-2.5 bg-aviation-600 rounded-xl text-xs font-semibold inline-flex items-center gap-2">
              <Plus size={14} /> Add Your First Material
            </button>
          </div>
        ) : (
          Object.entries(grouped).map(([modId, mats]) => (
            <div key={modId} className="space-y-2">
              <p className="text-[10px] font-bold text-gray-500 uppercase px-1">{getModuleLabel(modId)}</p>
              {mats.map(mat => {
                const expanded = expandedId === mat.id;
                const busy = generatingMcqs === mat.id;
                return (
                  <div key={mat.id} className="bg-cockpit-card rounded-xl border border-cockpit-border overflow-hidden">
                    <button
                      onClick={() => setExpandedId(expanded ? null : mat.id)}
                      className="w-full flex items-start gap-3 p-3 text-left"
                    >
                      <div className="w-8 h-8 rounded-lg bg-aviation-600/20 flex items-center justify-center shrink-0">
                        <FileText size={16} className="text-aviation-300" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold truncate">{mat.title}</p>
                        <p className="text-[10px] text-gray-500">
                          {mat.type} · {(mat.content || '').length} chars
                          {mat.author ? ` · ${mat.author}` : ''}
                        </p>
                      </div>
                      {expanded ? <ChevronUp size={14} className="text-gray-500 shrink-0" /> : <ChevronDown size={14} className="text-gray-500 shrink-0" />}
                    </button>

                    {expanded && (
                      <div className="border-t border-cockpit-border">
                        {/* Read content */}
                        <div className="p-4 max-h-96 overflow-y-auto card-content text-xs">
                          <ReactMarkdown>{mat.content || 'No content'}</ReactMarkdown>
                        </div>

                        {/* Actions */}
                        <div className="flex gap-2 p-3 border-t border-cockpit-border bg-cockpit-panel/50">
                          <button onClick={() => generateMcqs(mat)} disabled={busy}
                            className="flex-1 py-2.5 bg-aviation-600 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50">
                            {busy ? <Loader2 size={14} className="animate-spin" /> : <Brain size={14} />}
                            {busy ? 'Generating MCQs...' : 'Practice with 5 MCQs'}
                          </button>
                          <button onClick={() => deleteMaterial(mat.id)}
                            className="p-2.5 bg-red-500/20 text-red-400 rounded-lg">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
