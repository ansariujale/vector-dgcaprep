import { useMemo, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Loader2, Plane, Brain, Flame, CheckCircle2, ArrowRight, BookOpen, Upload, FileText } from 'lucide-react';
import AircraftLoader from '../components/AircraftLoader';
import ConceptCard, { ConceptCardModal } from '../components/ConceptCard';

const API = '/api';

const SUBJECTS = [
  'All', 'Materials & Hardware', 'Navigation', 'Meteorology', 'Air Regulation',
  'Technical General', 'Aircraft Systems', 'Aerodynamics', 'Radio Aids', 'Flight Planning',
];

export default function Feed() {
  const navigate = useNavigate();
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [liked, setLiked] = useState({});
  const [saved, setSaved] = useState({});
  const [activeSubject, setActiveSubject] = useState('All');
  const [dailyQuiz, setDailyQuiz] = useState(null);
  const [dailyStreak, setDailyStreak] = useState(0);
  const [activeCard, setActiveCard] = useState(null);

  useEffect(() => {
    let cancelled = false;

    // Load daily quiz status
    fetch(`${API}/quiz/daily/streak`).then(r => r.json()).then(d => setDailyStreak(d.streak)).catch(() => {});
    fetch(`${API}/quiz/daily`).then(r => r.json()).then(d => { if (d.date) setDailyQuiz(d); }).catch(() => {});

    Promise.all([
      fetch(`${API}/content`).then(r => r.json()).catch(() => []),
      fetch(`${API}/user/data`).then(r => r.json()).catch(() => ({ saved: [], liked: [] })),
    ]).then(([topics, userData]) => {
      if (cancelled) return;

      const safeTopics = Array.isArray(topics) ? topics : [];
      const safeUserData = userData && typeof userData === 'object' ? userData : { saved: [], liked: [] };

      setCards(safeTopics.map(t => ({
        id: t.id,
        title: t.title || 'Untitled',
        subject: t.subject || 'General',
        content: t.notes || t.content || '',
        type: t.source === 'external-pdf' ? 'pdf' : (t.source === 'ai' ? 'ai' : 'saved'),
        pdfId: t.pdf_id,
        source: t.source,
      })));

      const likedMap = {};
      const savedMap = {};
      (safeUserData.liked || []).forEach(id => { likedMap[id] = true; });
      (safeUserData.saved || []).forEach(id => { savedMap[id] = true; });
      setLiked(likedMap);
      setSaved(savedMap);
    }).catch(() => {
      if (cancelled) return;
      setCards([]);
    }).finally(() => {
      if (cancelled) return;
      setLoading(false);
    });

    return () => { cancelled = true; };
  }, []);

  const generateCard = async (subject) => {
    const topic = subject && subject !== 'All' ? subject : 'aviation fundamentals';
    setGenerating(true);
    try {
      // Use local RAG (Ollama) — finds relevant content from your uploaded PDFs + generates a card
      const res = await fetch(`${API}/rag/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic }),
      });
      const data = await res.json();
      if (data.error) {
        alert(data.error + '\n\nTip: Upload and index reference books first, or use "Create Card" to paste material directly.');
      } else if (data.notes) {
        const newCard = {
          id: Date.now().toString(),
          title: topic,
          subject: topic,
          content: data.notes,
          type: 'ai',
        };
        setCards(prev => [newCard, ...prev]);
      }
    } catch (e) {
      alert('Failed to generate. Make sure Ollama is running (see RAG Setup).');
    }
    setGenerating(false);
  };

  const toggleLike = async (id) => {
    setLiked(p => ({ ...p, [id]: !p[id] }));
    try {
      await fetch(`${API}/user/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardId: id }),
      });
    } catch (e) {}
  };

  const toggleSave = async (id) => {
    setSaved(p => ({ ...p, [id]: !p[id] }));
    try {
      await fetch(`${API}/user/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardId: id }),
      });
    } catch (e) {}
  };

  const filteredCards = activeSubject === 'All'
    ? cards
    : cards.filter(c => c.subject?.toLowerCase().includes(activeSubject.toLowerCase()));

  const activeCardState = useMemo(() => {
    if (!activeCard) return null;
    const card = filteredCards.find(c => c.id === activeCard.id) || activeCard;
    return {
      ...card,
      content: card?.content || '',
    };
  }, [activeCard, filteredCards]);

  if (loading) return <AircraftLoader text="Preparing your flight deck..." />;

  return (
    <div className="pb-20 lg:pb-6">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-cockpit-panel/70 backdrop-blur-xl border-b border-white/10 px-4 lg:hidden py-3">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <Plane size={20} className="text-cockpit-glow" />
              <span className="bg-gradient-to-r from-cockpit-glow to-aviation-400 bg-clip-text text-transparent">
                StudyHub
              </span>
            </h1>
            <p className="text-[10px] text-gray-500 ml-7">{cards.length} cards &middot; {filteredCards.length} showing</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate('/my-pdfs')}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-cockpit-card border border-cockpit-border rounded-full text-xs font-semibold hover:border-cockpit-glow"
              title="Upload & practice from your PDFs"
            >
              <Upload size={14} /> PDFs
            </button>
            <button
              onClick={() => navigate('/materials')}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-cockpit-card border border-cockpit-border rounded-full text-xs font-semibold hover:border-cockpit-glow"
              title="Study materials"
            >
              <BookOpen size={14} /> Notes
            </button>
            <button
              onClick={() => navigate('/create-card')}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-cockpit-card border border-cockpit-border rounded-full text-xs font-semibold hover:border-cockpit-glow"
              title="Create card from your material"
            >
              <FileText size={14} /> Create
            </button>
            <button
              onClick={() => generateCard(activeSubject)}
              disabled={generating}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-aviation-600 rounded-full text-xs font-semibold hover:bg-aviation-500 disabled:opacity-50"
            >
              {generating ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
              Generate
            </button>
          </div>
        </div>

        {/* Subject filter pills */}
        <div className="flex gap-2 mt-3 overflow-x-auto hide-scrollbar pb-1">
          {SUBJECTS.map(s => (
            <button
              key={s}
              onClick={() => setActiveSubject(s)}
              className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                activeSubject === s
                  ? 'bg-aviation-600 text-white'
                  : 'bg-cockpit-card text-gray-300 hover:bg-cockpit-border'
              }`}
            >
              {s}
              {s !== 'All' && (
                <span className="ml-1 text-[10px] opacity-60">
                  ({cards.filter(c => c.subject?.toLowerCase().includes(s.toLowerCase())).length})
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Daily Quiz Card — Feature 8 */}
      {dailyQuiz && (
        <div className="px-3 lg:px-6 mt-3">
          <div className={`rounded-lg p-4 border ${dailyQuiz.completed ? 'bg-green-500/5 border-green-500/20' : 'bg-white/5 border-white/10'}`}>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${dailyQuiz.completed ? 'bg-green-500/20' : 'bg-aviation-600/30'}`}>
                  {dailyQuiz.completed ? <CheckCircle2 size={20} className="text-green-400" /> : <Brain size={20} className="text-cockpit-glow" />}
                </div>
                <div>
                  <p className="text-sm font-bold">{dailyQuiz.completed ? 'Daily Challenge Done!' : 'Daily Challenge'}</p>
                  <p className="text-[10px] text-gray-500">
                    {dailyQuiz.completed ? `Scored ${dailyQuiz.score}/${dailyQuiz.total}` : `${dailyQuiz.total || 10} questions tailored to your weak areas`}
                  </p>
                </div>
              </div>
              {dailyStreak > 0 && (
                <div className="flex items-center gap-1 px-2 py-1 bg-amber-500/10 rounded-full">
                  <Flame size={12} className="text-amber-400" />
                  <span className="text-[10px] font-bold text-amber-400">{dailyStreak}</span>
                </div>
              )}
            </div>
            {!dailyQuiz.completed && (
              <button onClick={() => navigate('/quiz?daily=true')}
                className="w-full py-2.5 bg-aviation-600 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 mt-2">
                Start Challenge <ArrowRight size={14} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Feed Cards */}
      <div className="p-3 lg:p-6">
        {generating && filteredCards.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 size={40} className="animate-spin text-cockpit-glow mb-4" />
            <p className="text-gray-400 text-sm">Generating study card...</p>
          </div>
        )}

        {filteredCards.length === 0 && !generating && (
          <div className="text-center py-20">
            <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 mx-auto mb-4 flex items-center justify-center">
              <Plane size={28} className="text-cockpit-glow" />
            </div>
            <h2 className="text-lg font-bold text-gray-300 mb-2">
              {activeSubject === 'All' ? 'Your Study Feed' : `No ${activeSubject} cards`}
            </h2>
            <p className="text-sm text-gray-500 mb-6 px-8">
              {activeSubject === 'All'
                ? 'Tap "Generate" or pick a subject to start'
                : `Generate cards for ${activeSubject} or switch to "All"`}
            </p>
            <button
              onClick={() => generateCard(activeSubject)}
              className="px-6 py-3 bg-aviation-600 rounded-xl font-semibold text-sm pulse-glow"
            >
              Generate Cards
            </button>
          </div>
        )}

        <div className="space-y-4 lg:space-y-0 lg:columns-2 xl:columns-3 lg:[column-gap:16px]">
          {filteredCards.map(card => (
            <ConceptCard
              key={card.id}
              card={card}
              onOpen={(c) => setActiveCard(c)}
              onQuiz={(c) => navigate(`/quiz?topic=${encodeURIComponent(c.title)}&subject=${encodeURIComponent(c.subject)}`)}
              onOpenPdf={(c) => window.open(`${API}/pdfs/${c.pdfId}/download`, '_blank', 'noopener,noreferrer')}
            />
          ))}
        </div>

        {/* Load More */}
        {filteredCards.length > 0 && (
          <button
            onClick={() => generateCard(activeSubject)}
            disabled={generating}
            className="w-full py-4 text-center text-sm text-gray-400 hover:text-white"
          >
            {generating ? <Loader2 size={20} className="animate-spin mx-auto" /> : 'Load more cards'}
          </button>
        )}
      </div>

      <ConceptCardModal
        open={!!activeCardState}
        card={activeCardState}
        onClose={() => setActiveCard(null)}
        liked={!!(activeCardState && liked[activeCardState.id])}
        saved={!!(activeCardState && saved[activeCardState.id])}
        onLike={toggleLike}
        onSave={toggleSave}
        onQuiz={(c) => navigate(`/quiz?topic=${encodeURIComponent(c.title)}&subject=${encodeURIComponent(c.subject)}`)}
        onOpenPdf={(c) => window.open(`${API}/pdfs/${c.pdfId}/download`, '_blank', 'noopener,noreferrer')}
      />
    </div>
  );
}
