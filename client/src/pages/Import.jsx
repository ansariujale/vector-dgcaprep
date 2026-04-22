import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Upload, FileText, Loader2, CheckCircle2, Database,
  BookOpen, Plus, Trash2, AlertTriangle, ChevronDown, Tag
} from 'lucide-react';

const API = '/api';

function SelectMenu({ value, onChange, placeholder, options, icon: Icon = Tag, disabled = false }) {
  const wrapRef = useRef(null);
  const [open, setOpen] = useState(false);
  const selected = options.find(o => String(o.value) === String(value));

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
        className={`w-full min-w-0 px-4 py-3 bg-cockpit-panel border border-cockpit-border rounded-lg text-base outline-none flex items-center justify-between gap-2 ${
          disabled ? 'opacity-50' : ''
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <Icon size={16} className="text-gray-500 shrink-0" />
          <span className={`truncate ${selected ? 'text-gray-200' : 'text-gray-500'}`}>
            {selected ? selected.label : (placeholder || 'Select...')}
          </span>
        </span>
        <ChevronDown size={18} className={`text-gray-500 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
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

export default function Import() {
  const navigate = useNavigate();
  const [modules, setModules] = useState([]);
  const [stats, setStats] = useState(null);
  const [tab, setTab] = useState('questions');
  const [loading, setLoading] = useState(true);

  // Question import state
  const [selectedModule, setSelectedModule] = useState('');
  const [importSource, setImportSource] = useState('dgca');
  const [importYear, setImportYear] = useState('');
  const [importSession, setImportSession] = useState('');
  const [importCategory, setImportCategory] = useState('B1');
  const [textInput, setTextInput] = useState('');
  const [jsonInput, setJsonInput] = useState('');
  const [importMode, setImportMode] = useState('text');
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);

  // Study material state
  const [matModule, setMatModule] = useState('');
  const [matTitle, setMatTitle] = useState('');
  const [matType, setMatType] = useState('notes');
  const [matContent, setMatContent] = useState('');
  const [matUploading, setMatUploading] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch(`${API}/pdf-merge/modules`).then(r => r.json()).catch(() => []),
      fetch(`${API}/question-bank/stats`).then(r => r.json()).catch(() => ({ total: 0, byModule: [], byYear: [] })),
    ]).then(([mods, s]) => {
      setModules(mods);
      setStats(s);
      setLoading(false);
    });
  }, []);

  const refreshStats = () => {
    fetch(`${API}/question-bank/stats`).then(r => r.json()).then(setStats).catch(() => {});
  };

  const handleTextImport = async () => {
    if (!textInput.trim() || !selectedModule) return;
    setImporting(true);
    setResult(null);
    try {
      const res = await fetch(`${API}/question-bank/bulk-text`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: textInput,
          module_id: selectedModule,
          year: importYear ? Number(importYear) : null,
          session: importSession || null,
          source: importSource,
          category: importCategory,
        }),
      });
      const data = await res.json();
      setResult(data);
      if (data.imported > 0) refreshStats();
    } catch {
      setResult({ error: 'Failed to import' });
    }
    setImporting(false);
  };

  const handleJsonImport = async () => {
    if (!jsonInput.trim()) return;
    setImporting(true);
    setResult(null);
    try {
      let questions;
      try {
        const parsed = JSON.parse(jsonInput);
        questions = Array.isArray(parsed) ? parsed : parsed.questions || parsed.mcqs || [];
      } catch {
        setResult({ error: 'Invalid JSON format' });
        setImporting(false);
        return;
      }

      // Auto-add module_id if not present
      questions = questions.map(q => ({
        ...q,
        module_id: q.module_id || selectedModule,
        source: q.source || importSource,
        year: q.year || (importYear ? Number(importYear) : null),
        session: q.session || importSession || null,
        category: q.category || importCategory,
      }));

      const res = await fetch(`${API}/question-bank/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questions }),
      });
      const data = await res.json();
      setResult(data);
      if (data.imported > 0) refreshStats();
    } catch {
      setResult({ error: 'Failed to import' });
    }
    setImporting(false);
  };

  const handleMatSave = async () => {
    if (!matModule || !matTitle) return;
    setMatUploading(true);
    try {
      await fetch(`${API}/study-materials`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          module_id: matModule,
          title: matTitle,
          type: matType,
          content: matContent,
        }),
      });
      setMatTitle('');
      setMatContent('');
      window.vectorToast?.({ variant: 'success', title: 'Saved', message: 'Study material saved.' });
    } catch {
      window.vectorToast?.({ variant: 'error', title: 'Save failed', message: 'Failed to save study material.' });
    }
    setMatUploading(false);
  };

  if (loading) return <div className="flex items-center justify-center h-screen bg-cockpit-dark"><Loader2 size={24} className="animate-spin text-gray-400" /></div>;

  return (
    <div className="min-h-screen pb-20 bg-cockpit-dark">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-cockpit-dark/95 backdrop-blur-xl px-4 py-4 border-b border-cockpit-border">
        <div className="flex items-start gap-3">
          <button onClick={() => navigate(-1)} className="text-gray-400 hover:text-white transition-colors"><ArrowLeft size={20} /></button>
          <div className="h-12 w-12 rounded-2xl bg-cockpit-card border border-cockpit-border flex items-center justify-center mt-1 shrink-0">
            <Database size={24} className="text-gray-200" />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="font-extrabold leading-[1.1]">Import Data</h1>
            <p className="mt-3 text-base text-gray-400 leading-relaxed">Add DGCA questions & study materials</p>
          </div>
        </div>

        {/* Stats bar */}
        {stats && (
          <div className="grid grid-cols-3 gap-2 mt-4">
            <div className="bg-cockpit-card border border-cockpit-border rounded-xl p-3 text-center">
              <p className="text-lg font-bold text-gray-200">{stats.total}</p>
              <p className="text-xs text-gray-500">Questions</p>
            </div>
            <div className="bg-cockpit-card border border-cockpit-border rounded-xl p-3 text-center">
              <p className="text-lg font-bold text-gray-200">{stats.byModule?.length || 0}</p>
              <p className="text-xs text-gray-500">Modules</p>
            </div>
            <div className="bg-cockpit-card border border-cockpit-border rounded-xl p-3 text-center">
              <p className="text-lg font-bold text-gray-200">{stats.byYear?.length || 0}</p>
              <p className="text-xs text-gray-500">Years</p>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="mt-4 inline-flex gap-1 rounded-full bg-cockpit-panel border border-cockpit-border p-1">
          <button onClick={() => setTab('questions')}
            className={`px-4 py-2 rounded-full text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
              tab === 'questions' ? 'bg-amber-500 text-black' : 'text-gray-200 hover:bg-white/10'
            }`}>
            <Database size={16} className={tab === 'questions' ? 'text-black' : 'text-gray-400'} /> Questions
          </button>
          <button onClick={() => setTab('materials')}
            className={`px-4 py-2 rounded-full text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
              tab === 'materials' ? 'bg-amber-500 text-black' : 'text-gray-200 hover:bg-white/10'
            }`}>
            <BookOpen size={16} className={tab === 'materials' ? 'text-black' : 'text-gray-400'} /> Materials
          </button>
        </div>
      </div>

      <div className="p-5 space-y-5">
        {tab === 'questions' ? (
          <>
            {/* Module & metadata selectors */}
            <div className="bg-cockpit-card border border-cockpit-border rounded-xl p-4 space-y-3">
              <h3 className="text-sm font-bold">Import Settings</h3>
              <SelectMenu
                value={selectedModule}
                onChange={setSelectedModule}
                placeholder="Select Module *"
                options={[
                  { value: '', label: 'Select Module *' },
                  ...modules.map(m => ({ value: m.id, label: m.label, meta: m.short || '' })),
                ]}
                icon={Database}
              />
              <div className="grid grid-cols-2 gap-2">
                <SelectMenu
                  value={importSource}
                  onChange={setImportSource}
                  placeholder="Source"
                  options={[
                    { value: 'dgca', label: 'DGCA Paper' },
                    { value: 'easa', label: 'EASA Bank' },
                    { value: 'custom', label: 'Custom' },
                  ]}
                  icon={FileText}
                />
                <SelectMenu
                  value={importCategory}
                  onChange={setImportCategory}
                  placeholder="Category"
                  options={[
                    { value: 'B1', label: 'B1' },
                    { value: 'B2', label: 'B2' },
                    { value: 'B1_B2', label: 'B1 & B2' },
                    { value: 'B3', label: 'B3' },
                  ]}
                  icon={Tag}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" value={importYear} onChange={e => setImportYear(e.target.value)}
                  placeholder="Year (e.g., 2024)"
                  className="px-4 py-3 bg-cockpit-panel border border-cockpit-border rounded-lg text-base outline-none" />
                <input type="text" value={importSession} onChange={e => setImportSession(e.target.value)}
                  placeholder="Session (e.g., Session 1)"
                  className="px-4 py-3 bg-cockpit-panel border border-cockpit-border rounded-lg text-base outline-none" />
              </div>
            </div>

            {/* Import mode toggle */}
            <div className="inline-flex gap-1 rounded-full bg-cockpit-panel border border-cockpit-border p-1">
              <button onClick={() => setImportMode('text')}
                className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors ${importMode === 'text' ? 'bg-amber-500 text-black' : 'text-gray-200 hover:bg-white/10'}`}>
                Text Format
              </button>
              <button onClick={() => setImportMode('json')}
                className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors ${importMode === 'json' ? 'bg-amber-500 text-black' : 'text-gray-200 hover:bg-white/10'}`}>
                JSON Format
              </button>
            </div>

            {importMode === 'text' ? (
              <div className="bg-cockpit-card border border-cockpit-border rounded-xl p-4 space-y-3">
                <h3 className="text-sm font-bold">Paste Questions (Text Format)</h3>
                <p className="text-xs text-gray-400">
                  Format each question as: Q: question{'\n'}A: option{'\n'}B: option{'\n'}C: option{'\n'}D: option{'\n'}Answer: A{'\n'}Explanation: text{'\n'}{'\n'}(separate questions with blank lines)
                </p>
                <textarea value={textInput} onChange={e => setTextInput(e.target.value)}
                  placeholder={`Q: What is the unit of electric current?\nA: Volt\nB: Ampere\nC: Ohm\nD: Watt\nAnswer: B\nExplanation: The SI unit of electric current is Ampere.\n\nQ: Ohm's law states that...\nA: V = IR\nB: V = I/R\nC: R = VI\nD: I = VR\nAnswer: A`}
                  className="w-full px-4 py-3 bg-cockpit-panel border border-cockpit-border rounded-lg text-sm outline-none resize-none h-52 font-mono" />
                <button onClick={handleTextImport}
                  disabled={importing || !textInput.trim() || !selectedModule}
                  className="w-full py-3 bg-amber-500 text-black rounded-xl text-base font-semibold hover:bg-amber-400 transition-colors flex items-center justify-center gap-2 disabled:opacity-50">
                  {importing ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                  Import Questions
                </button>
              </div>
            ) : (
              <div className="bg-cockpit-card border border-cockpit-border rounded-xl p-4 space-y-3">
                <h3 className="text-sm font-bold">Paste Questions (JSON Format)</h3>
                <p className="text-xs text-gray-400">
                  Array of objects with: question, option_a, option_b, option_c, option_d, correct_option (a/b/c/d), explanation
                </p>
                <textarea value={jsonInput} onChange={e => setJsonInput(e.target.value)}
                  placeholder={`[\n  {\n    "question": "What is the unit of electric current?",\n    "option_a": "Volt",\n    "option_b": "Ampere",\n    "option_c": "Ohm",\n    "option_d": "Watt",\n    "correct_option": "b",\n    "explanation": "SI unit of current is Ampere"\n  }\n]`}
                  className="w-full px-4 py-3 bg-cockpit-panel border border-cockpit-border rounded-lg text-sm outline-none resize-none h-52 font-mono" />
                <button onClick={handleJsonImport}
                  disabled={importing || !jsonInput.trim()}
                  className="w-full py-3 bg-amber-500 text-black rounded-xl text-base font-semibold hover:bg-amber-400 transition-colors flex items-center justify-center gap-2 disabled:opacity-50">
                  {importing ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                  Import JSON
                </button>
              </div>
            )}

            {/* Result */}
            {result && (
              <div className={`rounded-xl p-3 flex items-center gap-2 ${result.error ? 'bg-red-500/10' : 'bg-green-500/10'}`}>
                {result.error ? <AlertTriangle size={16} className="text-red-400" /> : <CheckCircle2 size={16} className="text-green-400" />}
                <div>
                  {result.error ? (
                    <p className="text-xs text-red-400">{result.error}</p>
                  ) : (
                    <p className="text-xs text-green-400">
                      Imported {result.imported} questions{result.skipped > 0 ? ` (${result.skipped} skipped/duplicates)` : ''}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Per-module stats */}
            {stats?.byModule?.length > 0 && (
              <div className="bg-cockpit-card border border-cockpit-border rounded-xl p-4">
                <h3 className="text-sm font-bold mb-2">Question Bank</h3>
                <div className="space-y-1.5">
                  {stats.byModule.map(m => {
                    const mod = modules.find(mod => mod.id === m.module_id);
                    return (
                      <div key={m.module_id} className="flex items-center justify-between">
                        <span className="text-xs text-gray-400">{mod?.label || m.module_id}</span>
                        <span className="text-xs font-bold text-gray-200">{m.count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        ) : (
          /* Materials tab */
          <div className="bg-cockpit-card border border-cockpit-border rounded-xl p-4 space-y-3">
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
            />
            <input type="text" value={matTitle} onChange={e => setMatTitle(e.target.value)}
              placeholder="Title (e.g., EASA Module 3 Notes)"
              className="w-full px-4 py-3 bg-cockpit-panel border border-cockpit-border rounded-lg text-base outline-none" />
            <SelectMenu
              value={matType}
              onChange={setMatType}
              placeholder="Material type"
              options={[
                { value: 'notes', label: 'Notes' },
                { value: 'syllabus', label: 'Syllabus' },
                { value: 'summary', label: 'Summary' },
                { value: 'question_bank', label: 'Question Bank' },
              ]}
              icon={Tag}
            />
            <textarea value={matContent} onChange={e => setMatContent(e.target.value)}
              placeholder="Paste study material content here (supports markdown)..."
              className="w-full px-4 py-3 bg-cockpit-panel border border-cockpit-border rounded-lg text-base outline-none resize-none h-52" />
            <button onClick={handleMatSave}
              disabled={matUploading || !matModule || !matTitle}
              className="w-full py-3 bg-amber-500 text-black rounded-xl text-base font-semibold hover:bg-amber-400 transition-colors flex items-center justify-center gap-2 disabled:opacity-50">
              {matUploading ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
              Save Material
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
