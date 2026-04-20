import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Upload, FileText, Loader2, CheckCircle2, Database,
  BookOpen, Plus, Trash2, AlertTriangle
} from 'lucide-react';

const API = '/api';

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
      alert('Study material saved!');
    } catch {
      alert('Failed to save');
    }
    setMatUploading(false);
  };

  if (loading) return <div className="flex items-center justify-center h-screen"><Loader2 size={24} className="animate-spin text-aviation-400" /></div>;

  return (
    <div className="pb-20">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-cockpit-dark/95 backdrop-blur-lg px-4 py-3 border-b border-cockpit-border">
        <div className="flex items-center gap-3 mb-3">
          <button onClick={() => navigate(-1)}><ArrowLeft size={20} /></button>
          <div>
            <h1 className="text-lg font-bold">Import Data</h1>
            <p className="text-[10px] text-gray-500">Add DGCA questions & study materials</p>
          </div>
        </div>

        {/* Stats bar */}
        {stats && (
          <div className="flex gap-2 mb-3">
            <div className="flex-1 bg-aviation-500/10 rounded-xl p-2 text-center">
              <p className="text-sm font-bold text-aviation-300">{stats.total}</p>
              <p className="text-[10px] text-gray-500">Questions</p>
            </div>
            <div className="flex-1 bg-green-500/10 rounded-xl p-2 text-center">
              <p className="text-sm font-bold text-green-400">{stats.byModule?.length || 0}</p>
              <p className="text-[10px] text-gray-500">Modules</p>
            </div>
            <div className="flex-1 bg-amber-500/10 rounded-xl p-2 text-center">
              <p className="text-sm font-bold text-amber-400">{stats.byYear?.length || 0}</p>
              <p className="text-[10px] text-gray-500">Years</p>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-2">
          <button onClick={() => setTab('questions')}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${tab === 'questions' ? 'bg-aviation-600' : 'bg-cockpit-panel text-gray-400'}`}>
            <Database size={14} /> Questions
          </button>
          <button onClick={() => setTab('materials')}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${tab === 'materials' ? 'bg-aviation-600' : 'bg-cockpit-panel text-gray-400'}`}>
            <BookOpen size={14} /> Materials
          </button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {tab === 'questions' ? (
          <>
            {/* Module & metadata selectors */}
            <div className="bg-cockpit-card rounded-xl border border-cockpit-border p-4 space-y-3">
              <h3 className="text-sm font-bold">Import Settings</h3>
              <select value={selectedModule} onChange={e => setSelectedModule(e.target.value)}
                className="w-full px-3 py-2 bg-cockpit-panel border border-gray-700 rounded-lg text-xs outline-none">
                <option value="">Select Module *</option>
                {modules.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select value={importSource} onChange={e => setImportSource(e.target.value)}
                  className="px-3 py-2 bg-cockpit-panel border border-gray-700 rounded-lg text-xs outline-none">
                  <option value="dgca">DGCA Paper</option>
                  <option value="easa">EASA Bank</option>
                  <option value="custom">Custom</option>
                </select>
                <select value={importCategory} onChange={e => setImportCategory(e.target.value)}
                  className="px-3 py-2 bg-cockpit-panel border border-gray-700 rounded-lg text-xs outline-none">
                  <option value="B1">B1</option>
                  <option value="B2">B2</option>
                  <option value="B1_B2">B1 & B2</option>
                  <option value="B3">B3</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" value={importYear} onChange={e => setImportYear(e.target.value)}
                  placeholder="Year (e.g., 2024)"
                  className="px-3 py-2 bg-cockpit-panel border border-gray-700 rounded-lg text-xs outline-none" />
                <input type="text" value={importSession} onChange={e => setImportSession(e.target.value)}
                  placeholder="Session (e.g., Session 1)"
                  className="px-3 py-2 bg-cockpit-panel border border-gray-700 rounded-lg text-xs outline-none" />
              </div>
            </div>

            {/* Import mode toggle */}
            <div className="flex gap-2">
              <button onClick={() => setImportMode('text')}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold ${importMode === 'text' ? 'bg-aviation-600' : 'bg-cockpit-panel text-gray-400'}`}>
                Text Format
              </button>
              <button onClick={() => setImportMode('json')}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold ${importMode === 'json' ? 'bg-aviation-600' : 'bg-cockpit-panel text-gray-400'}`}>
                JSON Format
              </button>
            </div>

            {importMode === 'text' ? (
              <div className="bg-cockpit-card rounded-xl border border-cockpit-border p-4 space-y-3">
                <h3 className="text-sm font-bold">Paste Questions (Text Format)</h3>
                <p className="text-[10px] text-gray-500">
                  Format each question as: Q: question{'\n'}A: option{'\n'}B: option{'\n'}C: option{'\n'}D: option{'\n'}Answer: A{'\n'}Explanation: text{'\n'}{'\n'}(separate questions with blank lines)
                </p>
                <textarea value={textInput} onChange={e => setTextInput(e.target.value)}
                  placeholder={`Q: What is the unit of electric current?\nA: Volt\nB: Ampere\nC: Ohm\nD: Watt\nAnswer: B\nExplanation: The SI unit of electric current is Ampere.\n\nQ: Ohm's law states that...\nA: V = IR\nB: V = I/R\nC: R = VI\nD: I = VR\nAnswer: A`}
                  className="w-full px-3 py-2 bg-cockpit-panel border border-gray-700 rounded-lg text-xs outline-none resize-none h-48 font-mono" />
                <button onClick={handleTextImport}
                  disabled={importing || !textInput.trim() || !selectedModule}
                  className="w-full py-2.5 bg-aviation-600 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50">
                  {importing ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                  Import Questions
                </button>
              </div>
            ) : (
              <div className="bg-cockpit-card rounded-xl border border-cockpit-border p-4 space-y-3">
                <h3 className="text-sm font-bold">Paste Questions (JSON Format)</h3>
                <p className="text-[10px] text-gray-500">
                  Array of objects with: question, option_a, option_b, option_c, option_d, correct_option (a/b/c/d), explanation
                </p>
                <textarea value={jsonInput} onChange={e => setJsonInput(e.target.value)}
                  placeholder={`[\n  {\n    "question": "What is the unit of electric current?",\n    "option_a": "Volt",\n    "option_b": "Ampere",\n    "option_c": "Ohm",\n    "option_d": "Watt",\n    "correct_option": "b",\n    "explanation": "SI unit of current is Ampere"\n  }\n]`}
                  className="w-full px-3 py-2 bg-cockpit-panel border border-gray-700 rounded-lg text-xs outline-none resize-none h-48 font-mono" />
                <button onClick={handleJsonImport}
                  disabled={importing || !jsonInput.trim()}
                  className="w-full py-2.5 bg-aviation-600 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50">
                  {importing ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                  Import JSON
                </button>
              </div>
            )}

            {/* Result */}
            {result && (
              <div className={`rounded-xl p-3 flex items-center gap-2 ${result.error ? 'bg-red-500/10 border border-red-500/30' : 'bg-green-500/10 border border-green-500/30'}`}>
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
              <div className="bg-cockpit-card rounded-xl border border-cockpit-border p-4">
                <h3 className="text-sm font-bold mb-2">Question Bank</h3>
                <div className="space-y-1.5">
                  {stats.byModule.map(m => {
                    const mod = modules.find(mod => mod.id === m.module_id);
                    return (
                      <div key={m.module_id} className="flex items-center justify-between">
                        <span className="text-xs text-gray-400">{mod?.label || m.module_id}</span>
                        <span className="text-xs font-bold text-aviation-300">{m.count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        ) : (
          /* Materials tab */
          <div className="bg-cockpit-card rounded-xl border border-cockpit-border p-4 space-y-3">
            <h3 className="text-sm font-bold">Add Study Material</h3>
            <select value={matModule} onChange={e => setMatModule(e.target.value)}
              className="w-full px-3 py-2 bg-cockpit-panel border border-gray-700 rounded-lg text-xs outline-none">
              <option value="">Select Module *</option>
              {modules.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
            <input type="text" value={matTitle} onChange={e => setMatTitle(e.target.value)}
              placeholder="Title (e.g., EASA Module 3 Notes)"
              className="w-full px-3 py-2 bg-cockpit-panel border border-gray-700 rounded-lg text-xs outline-none" />
            <select value={matType} onChange={e => setMatType(e.target.value)}
              className="w-full px-3 py-2 bg-cockpit-panel border border-gray-700 rounded-lg text-xs outline-none">
              <option value="notes">Notes</option>
              <option value="syllabus">Syllabus</option>
              <option value="summary">Summary</option>
              <option value="question_bank">Question Bank</option>
            </select>
            <textarea value={matContent} onChange={e => setMatContent(e.target.value)}
              placeholder="Paste study material content here (supports markdown)..."
              className="w-full px-3 py-2 bg-cockpit-panel border border-gray-700 rounded-lg text-xs outline-none resize-none h-48" />
            <button onClick={handleMatSave}
              disabled={matUploading || !matModule || !matTitle}
              className="w-full py-2.5 bg-emerald-600 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50">
              {matUploading ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
              Save Material
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
