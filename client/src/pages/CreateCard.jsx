import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  Code,
  Eye,
  FileText,
  Heading1,
  Italic,
  List,
  ListOrdered,
  RotateCcw,
  Save,
  Tag,
  Type,
  Bold,
} from 'lucide-react';

const API = '/api';

export default function CreateCard() {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('General');
  const [content, setContent] = useState('');
  const [notes, setNotes] = useState('');
  const [previewMode, setPreviewMode] = useState('rendered'); // rendered | raw

  const contentRef = useRef(null);
  const notesRef = useRef(null);

  const canSave = title.trim().length > 0 && (content.trim().length > 0 || notes.trim().length > 0);

  const subjectSuggestions = useMemo(() => ([
    'General',
    'Aerodynamics',
    'Navigation',
    'Meteorology',
    'Regulations',
    'Instruments',
    'Human Factors',
  ]), []);

  const preview = useMemo(() => {
    const parts = [];
    if (content.trim()) parts.push(content.trim());
    if (notes.trim()) parts.push(`\n\n---\n\n${notes.trim()}`);
    return parts.join('');
  }, [content, notes]);

  const stats = useMemo(() => {
    const raw = `${title}\n${subject}\n${content}\n${notes}`.trim();
    const chars = raw.length;
    const words = raw ? raw.split(/\s+/).filter(Boolean).length : 0;
    const minutes = Math.max(1, Math.round(words / 180));

    const titleOk = title.trim().length >= 3;
    const contentOk = content.trim().length >= 40;
    const notesOk = notes.trim().length >= 10 || notes.trim().length === 0;
    const score = (titleOk ? 35 : 0) + (contentOk ? 55 : Math.min(55, Math.round((content.trim().length / 40) * 55))) + (notesOk ? 10 : 0);
    const completeness = Math.max(0, Math.min(100, score));

    return { chars, words, minutes, completeness, titleOk, contentOk };
  }, [title, subject, content, notes]);

  const applyMarkdown = (ref, before, after = '', placeholder = '') => {
    const el = ref?.current;
    if (!el) return;
    const value = el.value ?? '';
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || placeholder;
    const next = value.slice(0, start) + before + selected + after + value.slice(end);

    if (el === contentRef.current) setContent(next);
    if (el === notesRef.current) setNotes(next);

    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + before.length + selected.length + after.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const insertTemplate = (name) => {
    const templates = {
      definition: `## Definition\n\n**What it is:** \n\n**Why it matters:** \n\n## Key points\n\n- \n- \n\n## Example\n\n`,
      procedure: `## Procedure\n\n1. \n2. \n3. \n\n## Notes\n\n- \n`,
      comparison: `## Compare\n\n| Item | Summary | Use cases |\n|---|---|---|\n| A |  |  |\n| B |  |  |\n\n## Takeaway\n\n`,
      checklist: `## Checklist\n\n- [ ] \n- [ ] \n- [ ] \n\n## Common mistakes\n\n- \n`,
    };
    const t = templates[name];
    if (!t) return;
    if (!content.trim()) {
      setContent(t);
      requestAnimationFrame(() => contentRef.current?.focus());
      return;
    }
    applyMarkdown(contentRef, `\n\n${t}\n`);
  };

  const saveCard = async () => {
    if (!canSave) {
      setError('Title and content are required.');
      return;
    }
    setSaving(true);
    setError('');
    setSuccess(false);
    try {
      const res = await fetch(`${API}/content`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title.trim(), subject: subject.trim() || 'General', content, notes, source: 'manual' }),
      });
      const data = await res.json();
      if (!res.ok || data?.error) {
        setError(data?.error || 'Failed to save');
      } else {
        setSuccess(true);
      }
    } catch {
      setError('Could not connect to server.');
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (!saving) saveCard();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [saving, title, subject, content, notes]);

  useEffect(() => {
    if (!success) return;
    const t = setTimeout(() => setSuccess(false), 1800);
    return () => clearTimeout(t);
  }, [success]);

  return (
    <div className="pb-20">
      <div className="sticky top-0 z-40 bg-cockpit-dark/95 backdrop-blur-lg px-4 py-3 border-b border-cockpit-border lg:hidden">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="text-gray-300">
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-200 truncate">New Card</p>
            <p className="text-[10px] text-gray-500 truncate">Create study content</p>
          </div>
        </div>
      </div>

      <div className="px-4 lg:px-10 py-8 lg:py-10">
        <div className="max-w-6xl">
          <div className="flex items-start justify-between gap-3 mb-5">
            <div className="min-w-0">
              <p className="text-xs text-gray-500">Create</p>
              <h1 className="text-xl font-bold text-gray-200 truncate tracking-tight">Study Card</h1>
              <div className="mt-2 flex items-center gap-2">
                <div className="h-1.5 w-44 rounded-full bg-[rgb(var(--overlay)/0.06)] overflow-hidden">
                  <div className="h-1.5 bg-cockpit-glow transition-all" style={{ width: `${stats.completeness}%` }} />
                </div>
                <p className="text-[10px] text-gray-500">{stats.completeness}%</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/app')}
                className="ui-btn ui-btn-secondary text-xs"
              >
                Back to Feed
              </button>
              <button
                type="button"
                onClick={saveCard}
                disabled={saving || !canSave}
                className="ui-btn ui-btn-primary text-xs disabled:opacity-50"
              >
                <Save size={14} />
                {saving ? 'Saving' : 'Save'}
              </button>
            </div>
          </div>

          {success && (
            <div className="mb-4 rounded-lg border border-green-500/25 bg-green-500/10 px-3 py-2 flex items-center gap-2">
              <CheckCircle2 size={16} className="text-green-400 shrink-0" />
              <p className="text-xs text-green-200">Saved to your feed.</p>
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2 flex items-center gap-2">
              <AlertTriangle size={16} className="text-red-300 shrink-0" />
              <p className="text-xs text-red-200">{error}</p>
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="ui-card p-5">
              <div className="grid grid-cols-1 gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-cockpit-border">
                  <div className="flex items-center gap-2">
                    <Type size={14} className="text-gray-500" />
                    <p className="text-xs font-semibold text-gray-300">Editor</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => insertTemplate('definition')}
                      className="ui-chip text-gray-200"
                    >
                      Definition
                    </button>
                    <button
                      type="button"
                      onClick={() => insertTemplate('procedure')}
                      className="ui-chip text-gray-200"
                    >
                      Procedure
                    </button>
                    <button
                      type="button"
                      onClick={() => insertTemplate('comparison')}
                      className="ui-chip text-gray-200"
                    >
                      Compare
                    </button>
                    <button
                      type="button"
                      onClick={() => insertTemplate('checklist')}
                      className="ui-chip text-gray-200"
                    >
                      Checklist
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] text-gray-500 font-semibold">Title</label>
                  <input
                    type="text"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    placeholder="e.g. Bernoulli principle"
                    className="mt-2 ui-input text-sm"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-gray-500 font-semibold">Subject</label>
                  <input
                    type="text"
                    value={subject}
                    onChange={e => setSubject(e.target.value)}
                    placeholder="e.g. Aerodynamics"
                    className="mt-2 ui-input text-sm"
                  />
                  <div className="mt-2 flex flex-wrap gap-2">
                    {subjectSuggestions.map(s => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSubject(s)}
                        className={`ui-chip ${
                          subject === s
                            ? 'text-cockpit-glow'
                            : 'text-gray-200'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] text-gray-500 font-semibold flex items-center gap-2">
                    <FileText size={14} className="text-gray-500" />
                    Content
                  </label>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <ToolbarBtn onClick={() => applyMarkdown(contentRef, '# ', '', 'Heading')} icon={Heading1} label="Heading" />
                    <ToolbarBtn onClick={() => applyMarkdown(contentRef, '**', '**', 'bold')} icon={Bold} label="Bold" />
                    <ToolbarBtn onClick={() => applyMarkdown(contentRef, '*', '*', 'italic')} icon={Italic} label="Italic" />
                    <ToolbarBtn onClick={() => applyMarkdown(contentRef, '`', '`', 'code')} icon={Code} label="Code" />
                    <ToolbarBtn onClick={() => applyMarkdown(contentRef, '\n- ', '', 'item')} icon={List} label="List" />
                    <ToolbarBtn onClick={() => applyMarkdown(contentRef, '\n1. ', '', 'item')} icon={ListOrdered} label="Ordered" />
                  </div>
                  <textarea
                    ref={contentRef}
                    value={content}
                    onChange={e => setContent(e.target.value)}
                    placeholder="Write the main explanation. Markdown supported."
                    className="mt-2 ui-input text-sm resize-none h-52"
                  />
                  <div className="mt-2 flex items-center justify-between">
                    <p className="text-[10px] text-gray-500">{content.trim().length} chars</p>
                    {!stats.contentOk && (
                      <p className="text-[10px] text-gray-500">Add a bit more detail for a better card.</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] text-gray-500 font-semibold">Notes (optional)</label>
                  <textarea
                    ref={notesRef}
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    placeholder="Add key points, formulas, or mnemonics."
                    className="mt-2 ui-input text-sm resize-none h-32"
                  />
                  <div className="mt-2 flex items-center justify-between">
                    <p className="text-[10px] text-gray-500">{notes.trim().length} chars</p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => applyMarkdown(notesRef, '\n- ', '', 'key point')}
                        className="ui-btn ui-btn-secondary text-[11px] px-3 py-2"
                      >
                        <Tag size={14} className="text-gray-500" />
                        Bullet
                      </button>
                      <button
                        type="button"
                        onClick={() => { setTitle(''); setSubject('General'); setContent(''); setNotes(''); setError(''); setSuccess(false); }}
                        className="ui-btn ui-btn-secondary text-[11px] px-3 py-2"
                      >
                        <RotateCcw size={14} className="text-gray-500" />
                        Reset
                      </button>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-cockpit-border bg-[rgb(var(--overlay)/0.03)] px-4 py-3 flex items-center justify-between">
                  <p className="text-[11px] text-gray-500">Ctrl+Enter to save</p>
                  <div className="flex items-center gap-3 text-[11px] text-gray-500">
                    <span>{stats.words} words</span>
                    <span>{stats.minutes} min read</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="ui-panel p-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Eye size={14} className="text-gray-500" />
                  <p className="text-xs font-semibold text-gray-300">Preview</p>
                </div>
                <div className="flex items-center gap-1 rounded-lg border border-cockpit-border bg-[rgb(var(--overlay)/0.03)] p-1">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('rendered')}
                    className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold ${
                      previewMode === 'rendered' ? 'bg-[rgb(var(--overlay)/0.08)] text-gray-200' : 'text-gray-500 hover:text-gray-200'
                    }`}
                  >
                    Rendered
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('raw')}
                    className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold ${
                      previewMode === 'raw' ? 'bg-[rgb(var(--overlay)/0.08)] text-gray-200' : 'text-gray-500 hover:text-gray-200'
                    }`}
                  >
                    Markdown
                  </button>
                </div>
              </div>
              <div className="mt-4 rounded-lg border border-cockpit-border bg-[rgb(var(--overlay)/0.03)] p-5 overflow-y-auto max-h-[560px]">
                {preview ? (
                  previewMode === 'raw' ? (
                    <pre className="text-xs text-gray-300 whitespace-pre-wrap break-words">{preview}</pre>
                  ) : (
                    <div className="card-content text-sm">
                      <ReactMarkdown>{preview}</ReactMarkdown>
                    </div>
                  )
                ) : (
                  <div className="rounded-lg border border-cockpit-border bg-[rgb(var(--overlay)/0.02)] p-4">
                    <p className="text-xs text-gray-500">Use a template or start writing. Your card preview appears here.</p>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <div className="h-10 rounded-md bg-[rgb(var(--overlay)/0.04)] border border-cockpit-border" />
                      <div className="h-10 rounded-md bg-[rgb(var(--overlay)/0.04)] border border-cockpit-border" />
                      <div className="h-24 col-span-2 rounded-md bg-[rgb(var(--overlay)/0.04)] border border-cockpit-border" />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ToolbarBtn({ onClick, icon: Icon, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-9 px-3 rounded-lg border border-cockpit-border bg-[rgb(var(--overlay)/0.03)] hover:bg-[rgb(var(--overlay)/0.06)] flex items-center gap-2"
      title={label}
    >
      <Icon size={14} className="text-gray-500" />
      <span className="text-[11px] font-semibold text-gray-200">{label}</span>
    </button>
  );
}
