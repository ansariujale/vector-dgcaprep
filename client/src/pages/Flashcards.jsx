import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Loader2, RotateCcw, Sparkles, Plus, Trash2,
  ChevronLeft, ChevronRight, Check, X, Minus, BookOpen, Brain, Zap, ChevronDown, Tag
} from 'lucide-react';

const API = '/api';

function SelectMenu({ value, onChange, placeholder, options, icon: Icon = Tag, disabled = false, buttonClassName = '' }) {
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
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(v => !v)}
        className={`px-2 py-2.5 bg-cockpit-panel border border-cockpit-border rounded-lg text-sm outline-none flex items-center justify-between gap-2 ${
          disabled ? 'opacity-50' : ''
        } ${buttonClassName}`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <Icon size={14} className="text-gray-500 shrink-0" />
          <span className={`truncate ${selected ? 'text-gray-200' : 'text-gray-500'}`}>
            {selected ? selected.label : (placeholder || 'Select')}
          </span>
        </span>
        <ChevronDown size={16} className={`text-gray-500 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      <div className={`absolute right-0 mt-2 w-44 rounded-xl border border-cockpit-border bg-cockpit-card/95 backdrop-blur-xl overflow-hidden ${open ? 'block' : 'hidden'}`}>
        <div className="max-h-56 overflow-y-auto">
          {options.map((o, idx) => (
            <button
              key={`${o.value}-${idx}`}
              type="button"
              onClick={() => { onChange(o.value); setOpen(false); }}
              className={`w-full text-left px-3 py-2 hover:bg-[rgb(var(--overlay)/0.06)] ${
                String(o.value) === String(value) ? 'bg-[rgb(var(--overlay)/0.05)]' : ''
              }`}
            >
              <p className="text-xs font-semibold text-gray-200">{o.label}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Flashcards() {
  const navigate = useNavigate();
  const [cards, setCards] = useState([]);
  const [trash, setTrash] = useState([]);
  const [stats, setStats] = useState({ total: 0, mastered: 0, dueToday: 0 });
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [mode, setMode] = useState('browse'); // browse, review, create, trash
  const [currentIdx, setCurrentIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [genTopic, setGenTopic] = useState('');
  const [genCount, setGenCount] = useState(10);
  const [newFront, setNewFront] = useState('');
  const [newBack, setNewBack] = useState('');

  const fetchAll = () => {
    setLoading(true);
    Promise.all([
      fetch(`${API}/flashcards`).then(r => r.json()).catch(() => []),
      fetch(`${API}/flashcards/stats`).then(r => r.json()).catch(() => ({ total: 0, mastered: 0, dueToday: 0 })),
      fetch(`${API}/flashcards/trash`).then(r => r.json()).catch(() => []),
    ]).then(([c, s]) => {
      setCards(Array.isArray(c) ? c : []);
      setTrash(Array.isArray(s) ? s : []);
      setStats(s && typeof s === 'object'
        ? {
            total: Number(s.total) || 0,
            mastered: Number(s.mastered) || 0,
            dueToday: Number(s.dueToday) || 0,
          }
        : { total: 0, mastered: 0, dueToday: 0 });
    }).finally(() => {
      setLoading(false);
    });
  };

  useEffect(fetchAll, []);

  const startReview = async () => {
    setLoading(true);
    const reviewCards = await fetch(`${API}/flashcards/review`).then(r => r.json()).catch(() => []);
    const safeReviewCards = Array.isArray(reviewCards) ? reviewCards : [];
    if (safeReviewCards.length === 0) {
      window.vectorToast?.({ variant: 'info', title: 'Nothing due', message: 'No cards due for review. Add some flashcards first.' });
      setLoading(false);
      return;
    }
    setCards(safeReviewCards);
    setCurrentIdx(0);
    setFlipped(false);
    setMode('review');
    setLoading(false);
  };

  const reviewAnswer = async (quality) => {
    const card = cards[currentIdx];
    await fetch(`${API}/flashcards/${card.id}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quality }),
    }).catch(() => {});

    if (currentIdx < cards.length - 1) {
      setCurrentIdx(currentIdx + 1);
      setFlipped(false);
    } else {
      setMode('browse');
      fetchAll();
    }
  };

  const generateCards = async () => {
    if (!genTopic.trim()) return;
    setGenerating(true);
    try {
      const res = await fetch(`${API}/flashcards/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: genTopic, count: genCount }),
      });
      const data = await res.json();
      if (data.count > 0) {
        setGenTopic('');
        fetchAll();
      } else {
        window.vectorToast?.({ variant: 'error', title: 'Generate failed', message: 'Failed to generate flashcards.' });
      }
    } catch {
      window.vectorToast?.({ variant: 'error', title: 'Request failed', message: 'Error connecting to server.' });
    }
    setGenerating(false);
  };

  const createCard = async () => {
    if (!newFront.trim() || !newBack.trim()) return;
    await fetch(`${API}/flashcards`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ front: newFront, back: newBack }),
    });
    setNewFront('');
    setNewBack('');
    fetchAll();
  };

  const deleteCard = async (id) => {
    await fetch(`${API}/flashcards/${id}`, { method: 'DELETE' });
    fetchAll();
  };

  const restoreCard = async (id) => {
    await fetch(`${API}/flashcards/${id}/restore`, { method: 'POST' });
    fetchAll();
  };

  const purgeCard = async (id) => {
    const ok = await window.vectorConfirm?.({
      title: 'Delete forever?',
      message: 'Are you sure you want to delete this flashcard permanently? This cannot be undone.',
      confirmText: 'Delete forever',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;
    await fetch(`${API}/flashcards/${id}/purge`, { method: 'DELETE' });
    fetchAll();
  };

  if (loading) return <div className="flex items-center justify-center h-screen bg-cockpit-dark"><Loader2 size={24} className="animate-spin text-gray-400" /></div>;

  // Review mode
  if (mode === 'review' && cards.length > 0) {
    const card = cards[currentIdx];
    return (
      <div className="min-h-screen pb-20 p-4 bg-cockpit-dark">
        <div className="flex items-center justify-between mb-4">
          <button onClick={() => { setMode('browse'); fetchAll(); }}><ArrowLeft size={20} /></button>
          <span className="text-xs text-gray-500">{currentIdx + 1} / {cards.length}</span>
          <div className="w-5" />
        </div>

        {/* Progress */}
        <div className="w-full bg-white/10 rounded-full h-1.5 mb-6">
          <div className="bg-amber-400 h-1.5 rounded-full transition-all" style={{ width: `${((currentIdx + 1) / cards.length) * 100}%` }} />
        </div>

        {/* Card */}
        <div
          onClick={() => setFlipped(!flipped)}
          className="min-h-[300px] bg-cockpit-card border border-cockpit-border rounded-2xl p-6 flex flex-col items-center justify-center cursor-pointer relative overflow-hidden"
          style={{ perspective: '1000px' }}
        >
          <div className={`absolute top-3 right-3 px-2 py-0.5 rounded text-[10px] font-semibold ${
            !flipped ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-400'
          }`}>
            {flipped ? 'ANSWER' : 'QUESTION'}
          </div>

          <p className="text-center text-sm font-medium leading-relaxed whitespace-pre-wrap">
            {flipped ? card.back : card.front}
          </p>

          <p className="text-[10px] text-gray-600 mt-4">
            {flipped ? '' : 'Tap to reveal answer'}
          </p>
        </div>

        {/* Answer buttons (only when flipped) */}
        {flipped && (
          <div className="flex gap-2 mt-4">
            <button onClick={() => reviewAnswer(1)}
              className="flex-1 py-3 bg-red-500/20 text-red-400 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5">
              <X size={14} /> Forgot
            </button>
            <button onClick={() => reviewAnswer(3)}
              className="flex-1 py-3 bg-yellow-500/20 text-yellow-400 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5">
              <Minus size={14} /> Hard
            </button>
            <button onClick={() => reviewAnswer(5)}
              className="flex-1 py-3 bg-green-500/20 text-green-400 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5">
              <Check size={14} /> Easy
            </button>
          </div>
        )}
      </div>
    );
  }

  // Browse / Create mode
  return (
    <div className="min-h-screen pb-20 bg-cockpit-dark">
      <div className="sticky top-0 z-40 bg-cockpit-dark/95 backdrop-blur-xl px-4 py-3 border-b border-cockpit-border lg:hidden">
        <div className="flex items-center gap-3 mb-3">
          <button onClick={() => navigate(-1)}><ArrowLeft size={20} /></button>
          <h1 className="text-lg font-bold">Flashcards</h1>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-2 mb-3">
          <div className="bg-cockpit-card border border-cockpit-border rounded-xl p-2.5 text-center">
            <BookOpen size={15} className="text-gray-400 mx-auto mb-1" />
            <p className="text-sm font-bold">{stats.total}</p>
            <p className="text-[10px] text-gray-500">Total</p>
          </div>
          <div className="bg-cockpit-card border border-cockpit-border rounded-xl p-2.5 text-center">
            <Brain size={15} className="text-gray-400 mx-auto mb-1" />
            <p className="text-sm font-bold">{stats.mastered}</p>
            <p className="text-[10px] text-gray-500">Mastered</p>
          </div>
          <div className="bg-cockpit-card border border-cockpit-border rounded-xl p-2.5 text-center">
            <Zap size={15} className="text-gray-400 mx-auto mb-1" />
            <p className="text-sm font-bold">{stats.dueToday}</p>
            <p className="text-[10px] text-gray-500">Due Today</p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <button onClick={startReview}
            className="flex-1 py-2.5 bg-amber-500 text-black rounded-xl text-xs font-semibold hover:bg-amber-400 transition-colors flex items-center justify-center gap-1.5">
            <RotateCcw size={14} /> Review Due ({stats.dueToday})
          </button>
          <button onClick={() => setMode(mode === 'create' ? 'browse' : 'create')}
            className="py-2.5 px-4 bg-cockpit-card border border-cockpit-border rounded-xl text-xs font-semibold hover:bg-white/10 transition-colors flex items-center gap-1.5">
            <Plus size={14} /> Add
          </button>
          <button
            onClick={() => setMode(mode === 'trash' ? 'browse' : 'trash')}
            className={`py-2.5 px-4 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              mode === 'trash' ? 'bg-white/10 text-gray-200' : 'bg-cockpit-card border border-cockpit-border text-gray-200 hover:bg-white/10'
            }`}
            title="Trash"
          >
            <Trash2 size={14} /> Trash
          </button>
        </div>
      </div>

      <div className="p-4 space-y-5">
        {/* Create section */}
        {mode === 'create' && (
          <div className="bg-cockpit-card border border-cockpit-border rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-bold">Create Flashcard</h3>
            <textarea value={newFront} onChange={e => setNewFront(e.target.value)}
              placeholder="Front (Question/Term)..."
              className="w-full px-3 py-2 bg-cockpit-panel border border-cockpit-border rounded-lg text-sm outline-none resize-none h-20" />
            <textarea value={newBack} onChange={e => setNewBack(e.target.value)}
              placeholder="Back (Answer/Definition)..."
              className="w-full px-3 py-2 bg-cockpit-panel border border-cockpit-border rounded-lg text-sm outline-none resize-none h-20" />
            <button onClick={createCard} disabled={!newFront.trim() || !newBack.trim()}
              className="w-full py-2.5 bg-amber-500 text-black rounded-xl text-xs font-semibold hover:bg-amber-400 transition-colors disabled:opacity-50">
              Save Card
            </button>
          </div>
        )}

        {/* AI Generate */}
        <div className="bg-cockpit-card border border-cockpit-border rounded-xl p-4">
          <h3 className="text-sm font-bold mb-2 flex items-center gap-1.5">
            <Sparkles size={16} className="text-gray-400" /> AI Generate
          </h3>
          <div className="flex gap-2">
            <input type="text" value={genTopic} onChange={e => setGenTopic(e.target.value)}
              placeholder="Topic (e.g., Gas Turbine Engine)"
              className="flex-1 px-3 py-2.5 bg-cockpit-panel border border-cockpit-border rounded-lg text-sm outline-none" />
            <SelectMenu
              value={genCount}
              onChange={(v) => setGenCount(Number(v))}
              placeholder="Count"
              options={[5, 10, 15, 20].map(n => ({ value: n, label: String(n) }))}
              icon={Sparkles}
              buttonClassName="w-[92px]"
            />
            <button onClick={generateCards} disabled={generating || !genTopic.trim()}
              className="px-3 py-2.5 bg-amber-500 text-black rounded-lg text-sm font-semibold hover:bg-amber-400 transition-colors disabled:opacity-50">
              {generating ? <Loader2 size={14} className="animate-spin" /> : 'Go'}
            </button>
          </div>
        </div>

        {/* Trash */}
        {mode === 'trash' ? (
          trash.length === 0 ? (
            <div className="text-center py-12">
              <Trash2 size={40} className="mx-auto mb-3 text-gray-700" />
              <p className="text-sm text-gray-400">Trash is empty</p>
              <p className="text-xs text-gray-600 mt-1">Deleted cards will appear here</p>
            </div>
          ) : (
            <div className="space-y-0">
              <p className="text-xs text-gray-500">{trash.length} trashed</p>
              {trash.slice(0, 100).map((card, idx) => (
                <div key={card.id}>
                  <div className="group rounded-xl p-3.5 hover:bg-white/5 transition-colors">
                    <div className="flex items-start gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold mb-1">{card.front}</p>
                        <p className="text-xs text-gray-400 line-clamp-2">{card.back}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => restoreCard(card.id)}
                          className="px-3 py-1.5 rounded-lg bg-white/5 text-gray-200 text-xs font-semibold hover:bg-white/10 transition-colors"
                        >
                          Restore
                        </button>
                        <button
                          onClick={() => purgeCard(card.id)}
                          className="p-1 text-gray-600 hover:text-red-400 transition-colors"
                          title="Delete forever"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    {card.topic && (
                      <span className="inline-block mt-1.5 px-2 py-0.5 bg-white/5 text-gray-300 rounded text-[10px]">{card.topic}</span>
                    )}
                  </div>
                  {idx < Math.min(trash.length, 100) - 1 && <div className="mx-3 border-t border-white/10" />}
                </div>
              ))}
            </div>
          )
        ) : cards.length === 0 ? (
          <div className="text-center py-12">
            <BookOpen size={40} className="mx-auto mb-3 text-gray-700" />
            <p className="text-sm text-gray-400">No flashcards yet</p>
            <p className="text-xs text-gray-600 mt-1">Create manually or generate with AI</p>
          </div>
        ) : (
          <div className="space-y-0">
            <p className="text-xs text-gray-500">{cards.length} cards</p>
            {cards.slice(0, 50).map((card, idx) => (
              <div key={card.id}>
                <div className="group rounded-xl p-3.5 hover:bg-white/5 transition-colors">
                <div className="flex items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold mb-1">{card.front}</p>
                    <p className="text-xs text-gray-400 line-clamp-2">{card.back}</p>
                  </div>
                  <button
                    onClick={() => deleteCard(card.id)}
                    className="p-1 text-gray-600 hover:text-red-400 transition-colors"
                    title="Move to trash"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                {card.topic && (
                  <span className="inline-block mt-1.5 px-2 py-0.5 bg-white/5 text-gray-300 rounded text-[10px]">{card.topic}</span>
                )}
              </div>
                {idx < Math.min(cards.length, 50) - 1 && <div className="mx-3 border-t border-white/10" />}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
