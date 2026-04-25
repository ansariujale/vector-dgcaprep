import { useMemo, useRef, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { Sparkles, Loader2, Brain, Flame, CheckCircle2, ArrowRight, BookOpen, Upload, FileText, ChevronLeft, ChevronUp, ChevronDown, Heart, Bookmark, Trash2, Hand } from 'lucide-react';
import AircraftLoader from '../components/AircraftLoader';
import ConceptCard, { ConceptCardModal } from '../components/ConceptCard';
import { supabase, isSupabaseConfigured } from '../supabaseClient';

const API = '/api';
const DECK_HINT_KEY = 'vector.feed.deckHintSeen';
const CARD_GESTURE_HINT_KEY = 'vector.feed.cardGestureHintSeen';

const SUBJECTS = [
  'All', 'Materials & Hardware', 'Navigation', 'Meteorology', 'Air Regulation',
  'Technical General', 'Aircraft Systems', 'Aerodynamics', 'Radio Aids', 'Flight Planning',
];

const LOCAL_TRASH_KEY = 'vector.localTrash';

function readLocalTrash() {
  try {
    const raw = localStorage.getItem(LOCAL_TRASH_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalTrash(items) {
  try {
    localStorage.setItem(LOCAL_TRASH_KEY, JSON.stringify(items));
  } catch {}
}

function upsertLocalTrashFromCard(card) {
  if (!card) return;
  const id = card.id;
  if (id == null) return;
  const entry = {
    id,
    title: card.title || 'Untitled',
    subject: card.subject || 'General',
    content: card.content || null,
    notes: card.content || null,
    source: card.source || (card.type === 'pdf' ? 'external-pdf' : (card.type === 'ai' ? 'ai' : 'manual')),
    pdf_id: card.pdfId ?? null,
    deleted_at: new Date().toISOString(),
  };
  const items = readLocalTrash();
  const idx = items.findIndex(x => x && String(x.id) === String(id));
  const next = idx >= 0
    ? items.map((x, i) => (i === idx ? { ...x, ...entry } : x))
    : [entry, ...items];
  writeLocalTrash(next.slice(0, 300));
}

function removeLocalTrashById(id) {
  if (id == null) return;
  const items = readLocalTrash();
  const next = items.filter(x => x && String(x.id) !== String(id));
  writeLocalTrash(next);
}

function localTrashIdSet() {
  return new Set(readLocalTrash().map(x => String(x?.id)));
}

function VectorMark({ className = '' }) {
  return (
    <svg width="28" height="25" viewBox="0 0 28 25" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <path
        d="M2.74273 10.4703H0.746094L6.50912 24.4928H8.27887C8.27887 24.4928 9.01775 17.104 14.2688 10.4703C20.7579 2.27257 27.7461 0.492798 27.7461 0.492798C27.7461 0.492798 19.578 1.89505 13.3612 8.31302C9.21444 12.0094 6.50912 19.4231 6.50912 19.4231L2.74273 10.4703Z"
        stroke="currentColor"
      />
    </svg>
  );
}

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
  const [mobileMode, setMobileMode] = useState('deck');
  const [mobileDeck, setMobileDeck] = useState([]);
  const [switcherIndex, setSwitcherIndex] = useState(0);
  const [deckDx, setDeckDx] = useState(0);
  const [deckPhase, setDeckPhase] = useState('idle');
  const [switcherPos, setSwitcherPos] = useState(0);
  const [switcherDragging, setSwitcherDragging] = useState(false);
  const [switcherDy, setSwitcherDy] = useState(0);
  const [showDeckHint, setShowDeckHint] = useState(false);
  const [showCardGestureHint, setShowCardGestureHint] = useState(false);
  const deckStartRef = useRef({ x: 0, y: 0, pointerId: null });
  const switcherStartRef = useRef({ x: 0, y: 0, pointerId: null });
  const switcherWidthRef = useRef(1);
  const switcherBasePosRef = useRef(0);
  const switcherAxisRef = useRef(null);
  const switcherIgnoreRef = useRef(false);
  const switcherBusyRef = useRef(false);
  const cardHintTimerRef = useRef(0);
  const pillWrapRef = useRef(null);
  const pillRefs = useRef(new Map());
  const pillScrollRafRef = useRef(0);
  const pillProgrammaticRef = useRef(false);

  const openPdf = async (pdfId) => {
    try {
      const { data } = await supabase?.auth.getSession();
      const token = data?.session?.access_token;
      if (!token) return;
      window.open(`${API}/pdfs/${pdfId}/download?token=${encodeURIComponent(token)}`, '_blank', 'noopener,noreferrer');
    } catch {}
  };

  useEffect(() => {
    try {
      setShowDeckHint(localStorage.getItem(DECK_HINT_KEY) !== '1');
    } catch {
      setShowDeckHint(true);
    }
  }, []);

  useEffect(() => {
    if (mobileMode !== 'switcher') return;
    if (cardHintTimerRef.current) {
      window.clearTimeout(cardHintTimerRef.current);
      cardHintTimerRef.current = 0;
    }
    let seen = false;
    try {
      seen = localStorage.getItem(CARD_GESTURE_HINT_KEY) === '1';
    } catch {}
    if (seen) return;
    setShowCardGestureHint(true);
    cardHintTimerRef.current = window.setTimeout(() => {
      setShowCardGestureHint(false);
    }, 2600);
    return () => {
      if (cardHintTimerRef.current) {
        window.clearTimeout(cardHintTimerRef.current);
        cardHintTimerRef.current = 0;
      }
    };
  }, [mobileMode]);

  const markDeckHintSeen = () => {
    setShowDeckHint(false);
    try {
      localStorage.setItem(DECK_HINT_KEY, '1');
    } catch {}
  };

  const markCardHintSeen = () => {
    setShowCardGestureHint(false);
    if (cardHintTimerRef.current) {
      window.clearTimeout(cardHintTimerRef.current);
      cardHintTimerRef.current = 0;
    }
    try {
      localStorage.setItem(CARD_GESTURE_HINT_KEY, '1');
    } catch {}
  };

  const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

  useEffect(() => {
    let cancelled = false;

    // Load daily quiz status
    fetch(`${API}/quiz/daily/streak`).then(r => r.json()).then(d => setDailyStreak(d.streak)).catch(() => {});
    fetch(`${API}/quiz/daily`).then(r => r.json()).then(d => { if (d.date) setDailyQuiz(d); }).catch(() => {});

    const run = async () => {
      try {
        if (!isSupabaseConfigured()) {
          if (!cancelled) setLoading(false);
          return;
        }

        const { data: userData } = await supabase.auth.getUser();
        const userId = userData?.user?.id;
        if (!userId) {
          if (!cancelled) {
            setCards([]);
            setLiked({});
            setSaved({});
            setLoading(false);
          }
          return;
        }

        const [{ data: dbCards, error: cardsErr }, { data: dbState, error: stateErr }] = await Promise.all([
          supabase
            .from('cards')
            .select('card_id, title, subject, content, source, document_id, created_at, trashed_at, deleted_at')
            .eq('user_id', userId)
            .is('trashed_at', null)
            .is('deleted_at', null)
            .order('created_at', { ascending: false }),
          supabase
            .from('card_state')
            .select('card_id, saved, liked')
            .eq('user_id', userId),
        ]);

        if (cardsErr) throw cardsErr;
        if (stateErr) throw stateErr;

        const trashedIds = localTrashIdSet();
        const safeCards = Array.isArray(dbCards) ? dbCards : [];
        const safeState = Array.isArray(dbState) ? dbState : [];

        const likedMap = {};
        const savedMap = {};
        safeState.forEach((row) => {
          const id = String(row.card_id);
          if (row.liked) likedMap[id] = true;
          if (row.saved) savedMap[id] = true;
        });

        const mapped = safeCards
          .map((t) => ({
            id: String(t.card_id),
            title: t.title || 'Untitled',
            subject: t.subject || 'General',
            content: t.content || '',
            type: t.source === 'external-pdf' ? 'pdf' : (t.source === 'ai' ? 'ai' : 'saved'),
            pdfId: t.document_id ?? null,
            source: t.source,
          }))
          .filter((c) => !trashedIds.has(String(c.id)));

        if (!cancelled) {
          setCards(mapped);
          setLiked(likedMap);
          setSaved(savedMap);
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setCards([]);
          setLiked({});
          setSaved({});
          setLoading(false);
        }
      }
    };

    run();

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
        window.vectorToast?.({
          variant: 'error',
          title: 'Generate failed',
          message: `${data.error}\n\nTip: Upload and index reference books first, or use "Create Card" to paste material directly.`,
        });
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
      window.vectorToast?.({ variant: 'error', title: 'Generate failed', message: 'Failed to generate. Make sure the server is running.' });
    }
    setGenerating(false);
  };

  const toggleLike = async (id) => {
    let nextLiked = false;
    setLiked((p) => {
      nextLiked = !p[id];
      return { ...p, [id]: nextLiked };
    });
    try {
      if (!isSupabaseConfigured()) return;
      const { data: userData } = await supabase.auth.getUser();
      const userId = userData?.user?.id;
      if (!userId) return;
      const { error } = await supabase
        .from('card_state')
        .upsert({ user_id: userId, card_id: String(id), liked: nextLiked }, { onConflict: 'user_id,card_id' });
      if (error) throw error;
    } catch {
      setLiked((p) => ({ ...p, [id]: !nextLiked }));
    }
  };

  const toggleSave = async (id) => {
    let nextSaved = false;
    setSaved((p) => {
      nextSaved = !p[id];
      return { ...p, [id]: nextSaved };
    });
    try {
      if (!isSupabaseConfigured()) return;
      const { data: userData } = await supabase.auth.getUser();
      const userId = userData?.user?.id;
      if (!userId) return;
      const { error } = await supabase
        .from('card_state')
        .upsert({ user_id: userId, card_id: String(id), saved: nextSaved }, { onConflict: 'user_id,card_id' });
      if (error) throw error;
    } catch {
      setSaved((p) => ({ ...p, [id]: !nextSaved }));
    }
  };

  const deleteCard = async (card) => {
    const id = card?.id;
    if (!id) return;
    upsertLocalTrashFromCard(card);
    setCards(prev => prev.filter(c => String(c.id) !== String(id)));
    setActiveCard(null);

    try {
      if (!isSupabaseConfigured()) throw new Error('Supabase not configured');
      const { data: userData } = await supabase.auth.getUser();
      const userId = userData?.user?.id;
      if (!userId) throw new Error('No user');
      const { error } = await supabase
        .from('cards')
        .update({ trashed_at: new Date().toISOString() })
        .eq('user_id', userId)
        .eq('card_id', String(id));
      if (error) throw error;
      removeLocalTrashById(id);
      window.vectorToast?.({ variant: 'success', title: 'Moved to Trash', message: 'Card moved to Trash.' });
    } catch (e) {
      window.vectorToast?.({
        variant: 'error',
        title: 'Move to Trash failed',
        message: 'Moved to Trash locally so it won’t come back on reload.',
      });
    }
  };

  const filteredCards = activeSubject === 'All'
    ? cards
    : cards.filter(c => c.subject?.toLowerCase().includes(activeSubject.toLowerCase()));

  useEffect(() => {
    setMobileDeck(filteredCards);
    setSwitcherIndex(i => Math.min(Math.max(0, i), Math.max(0, filteredCards.length - 1)));
    setSwitcherPos(p => Math.min(Math.max(0, p), Math.max(0, filteredCards.length - 1)));
  }, [filteredCards]);

  useEffect(() => {
    setSwitcherIndex(0);
    setSwitcherPos(0);
    setMobileMode('deck');
    setDeckDx(0);
    setDeckPhase('idle');
    setSwitcherDragging(false);
    setSwitcherDy(0);
  }, [activeSubject]);

  useEffect(() => {
    if (mobileMode !== 'switcher') return;
    const wrap = pillWrapRef.current;
    if (!wrap) return;
    const card = mobileDeck[switcherIndex];
    if (!card) return;
    const el = pillRefs.current.get(card.id);
    if (!el) return;
    pillProgrammaticRef.current = true;
    el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    window.setTimeout(() => { pillProgrammaticRef.current = false; }, 250);
  }, [mobileDeck, mobileMode, switcherIndex]);

  useEffect(() => {
    if (switcherDragging) return;
    setSwitcherPos(switcherIndex);
  }, [switcherDragging, switcherIndex]);

  const clampIndex = (n) => {
    const max = Math.max(0, mobileDeck.length - 1);
    return Math.min(max, Math.max(0, n));
  };

  const switcherActiveIndex = switcherDragging ? clampIndex(Math.round(switcherPos)) : switcherIndex;

  const onDeckPointerDown = (e) => {
    if (mobileMode !== 'deck') return;
    if (!mobileDeck.length) return;
    setDeckPhase('drag');
    setDeckDx(0);
    deckStartRef.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
  };

  const onDeckPointerMove = (e) => {
    if (deckPhase !== 'drag') return;
    if (deckStartRef.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - deckStartRef.current.x;
    const dy = e.clientY - deckStartRef.current.y;
    if (Math.abs(dy) > Math.abs(dx) * 1.35) return;
    setDeckDx(dx);
  };

  const onDeckPointerUp = (e) => {
    if (deckPhase !== 'drag') return;
    if (deckStartRef.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - deckStartRef.current.x;
    const dy = e.clientY - deckStartRef.current.y;
    const tap = Math.abs(dx) < 6 && Math.abs(dy) < 6;
    const threshold = 84;

    if (tap) {
      if (showDeckHint) markDeckHintSeen();
      setMobileMode('switcher');
      setSwitcherIndex(0);
      setSwitcherPos(0);
      setDeckPhase('idle');
      setDeckDx(0);
      return;
    }

    if (Math.abs(dx) >= threshold) {
      if (showDeckHint) markDeckHintSeen();
      const dir = dx >= 0 ? 1 : -1;
      setDeckPhase('fly');
      setDeckDx(dir * Math.max(420, window.innerWidth));
      window.setTimeout(() => {
        setMobileDeck(prev => {
          if (!prev || prev.length < 2) return prev;
          const [first, ...rest] = prev;
          return [...rest, first];
        });
        setDeckPhase('idle');
        setDeckDx(0);
      }, 190);
      return;
    }

    setDeckPhase('snap');
    setDeckDx(0);
    window.setTimeout(() => setDeckPhase('idle'), 170);
  };

  const onSwitcherPointerDown = (e) => {
    if (mobileMode !== 'switcher') return;
    if (!mobileDeck.length) return;
    if (switcherBusyRef.current) return;
    if (e.target && (e.target.closest?.('.mobile-card-content') || e.target.closest?.('button,a,input,textarea,label'))) {
      switcherIgnoreRef.current = true;
      return;
    }
    switcherIgnoreRef.current = false;
    setSwitcherDragging(true);
    setSwitcherDy(0);
    switcherAxisRef.current = null;
    const rect = e.currentTarget.getBoundingClientRect();
    switcherWidthRef.current = Math.max(1, rect.width);
    switcherBasePosRef.current = switcherPos;
    switcherStartRef.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
  };

  const onSwitcherPointerMove = (e) => {
    if (!switcherDragging) return;
    if (switcherIgnoreRef.current) return;
    if (switcherBusyRef.current) return;
    if (switcherStartRef.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - switcherStartRef.current.x;
    const dy = e.clientY - switcherStartRef.current.y;
    const slop = 10;
    if (!switcherAxisRef.current) {
      if (Math.abs(dx) < slop && Math.abs(dy) < slop) return;
      switcherAxisRef.current = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      if (showCardGestureHint) markCardHintSeen();
    }

    if (switcherAxisRef.current === 'x') {
      setSwitcherDy(0);
      const progress = -dx / switcherWidthRef.current;
      const next = Math.min(Math.max(0, switcherBasePosRef.current + progress), Math.max(0, mobileDeck.length - 1));
      setSwitcherPos(next);
      return;
    }

    const clamped = Math.max(-140, Math.min(140, dy));
    setSwitcherDy(clamped);
  };

  const onSwitcherPointerUp = (e) => {
    if (!switcherDragging) return;
    if (switcherBusyRef.current) return;
    if (switcherIgnoreRef.current) {
      switcherIgnoreRef.current = false;
      return;
    }
    if (switcherStartRef.current.pointerId !== e.pointerId) return;
    setSwitcherDragging(false);
    const dx = e.clientX - switcherStartRef.current.x;
    const dy = e.clientY - switcherStartRef.current.y;
    const axis = switcherAxisRef.current || (Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y');
    switcherAxisRef.current = null;

    if (axis === 'y') {
      const threshold = 92;
      const activeIdx = clampIndex(Math.round(switcherPos));
      const card = mobileDeck[activeIdx];

      const run = async () => {
        if (!card) return;
        if (dy > -threshold && dy < threshold) {
          setSwitcherDy(0);
          return;
        }

        switcherBusyRef.current = true;
        try {
          if (dy <= -threshold) {
            setSwitcherDy(-140);
            const ok = await window.vectorConfirm?.({
              title: 'Move to Trash?',
              message: 'Swipe up detected. Move this card to Trash?',
              confirmText: 'Move to Trash',
              cancelText: 'Cancel',
              variant: 'danger',
            });
            if (!ok) {
              setSwitcherDy(0);
              return;
            }

            setSwitcherDy(-260);
            await wait(240);
            await deleteCard(card);
            setSwitcherDy(0);
            const nextLen = Math.max(0, mobileDeck.length - 1);
            const nextIdx = Math.min(activeIdx, Math.max(0, nextLen - 1));
            setSwitcherIndex(nextIdx);
            setSwitcherPos(nextIdx);
            return;
          }

          setSwitcherDy(140);
          await wait(180);
          const wasSaved = !!saved[card.id];
          await toggleSave(card.id);
          setSwitcherDy(0);
          window.vectorToast?.({
            variant: 'success',
            title: wasSaved ? 'Removed from Saved' : 'Saved',
            message: wasSaved ? 'Card removed from Saved.' : 'Card saved.',
          });
        } finally {
          switcherBusyRef.current = false;
        }
      };

      run();
      return;
    }

    setSwitcherDy(0);
    const target = clampIndex(Math.round(switcherPos));
    setSwitcherIndex(target);
    setSwitcherPos(target);
  };

  const onPillScroll = () => {
    if (pillProgrammaticRef.current) return;
    const wrap = pillWrapRef.current;
    if (!wrap) return;
    if (pillScrollRafRef.current) return;
    pillScrollRafRef.current = window.requestAnimationFrame(() => {
      pillScrollRafRef.current = 0;
      const center = wrap.getBoundingClientRect().left + wrap.getBoundingClientRect().width / 2;
      let best = null;
      let bestDist = Infinity;
      mobileDeck.forEach((card, idx) => {
        const el = pillRefs.current.get(card.id);
        if (!el) return;
        const r = el.getBoundingClientRect();
        const c = r.left + r.width / 2;
        const d = Math.abs(c - center);
        if (d < bestDist) {
          bestDist = d;
          best = idx;
        }
      });
      if (best != null && best !== switcherIndex) {
        setSwitcherIndex(best);
        setSwitcherPos(best);
      }
    });
  };

  const MobileExpandedCard = ({ card }) => {
    const isPdf = card?.type === 'pdf';
    const likedOn = !!liked[card?.id];
    const savedOn = !!saved[card?.id];

    return (
      <div className="h-full rounded-3xl overflow-hidden border border-[color:rgb(var(--cockpit-border)/0.22)] bg-cockpit-card/95 backdrop-blur-xl shadow-none flex flex-col">
        <div className="px-5 pt-5 pb-3">
          <p className="text-sm font-extrabold tracking-tight text-[rgb(var(--text-primary))]">{card?.title || 'Untitled'}</p>
          <p className="text-xs text-[rgb(var(--text-muted))] mt-0.5">{isPdf ? 'PDF · ' : ''}{card?.subject || 'General'}</p>
        </div>

        <div className="px-5 pb-5 card-content mobile-card-content flex-1 min-h-0 overflow-y-auto">
          <ReactMarkdown>{card?.content || ''}</ReactMarkdown>
        </div>

        <div className="px-4 py-3 border-t border-cockpit-border flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => toggleLike(card.id)}
              className="h-9 w-9 rounded-xl border border-cockpit-border bg-[rgb(var(--overlay)/0.04)] hover:bg-[rgb(var(--overlay)/0.08)] flex items-center justify-center"
              aria-label={likedOn ? 'Unlike' : 'Like'}
            >
              <Heart size={16} className={likedOn ? 'fill-red-500 text-red-500' : 'text-gray-300'} />
            </button>
            <button
              type="button"
              onClick={() => toggleSave(card.id)}
              className="h-9 w-9 rounded-xl border border-cockpit-border bg-[rgb(var(--overlay)/0.04)] hover:bg-[rgb(var(--overlay)/0.08)] flex items-center justify-center"
              aria-label={savedOn ? 'Unsave' : 'Save'}
            >
              <Bookmark size={16} className={savedOn ? 'fill-cockpit-glow text-cockpit-glow' : 'text-gray-300'} />
            </button>
            <button
              type="button"
              onClick={async () => {
                const ok = await window.vectorConfirm?.({
                  title: 'Move to Trash?',
                  message: 'Are you sure you want to move this card to Trash?',
                  confirmText: 'Move to Trash',
                  cancelText: 'Cancel',
                  variant: 'danger',
                });
                if (!ok) return;
                deleteCard(card);
              }}
              className="h-9 w-9 rounded-xl border border-cockpit-border bg-[rgb(var(--overlay)/0.04)] hover:bg-[rgb(var(--overlay)/0.08)] flex items-center justify-center"
              aria-label="Delete"
            >
              <Trash2 size={16} className="text-gray-300" />
            </button>
          </div>

          {isPdf ? (
            <button
              type="button"
              onClick={() => openPdf(card.pdfId)}
              className="px-3.5 py-2 rounded-xl bg-red-500/15 text-red-200 text-xs font-semibold hover:bg-red-500/22 border border-red-500/25"
            >
              Open PDF
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate(`/quiz?topic=${encodeURIComponent(card.title)}&subject=${encodeURIComponent(card.subject)}`)}
              className="px-3.5 py-2 rounded-xl bg-aviation-600/25 text-aviation-100 text-xs font-semibold hover:bg-aviation-600/35 border border-aviation-500/25"
            >
              Quiz
            </button>
          )}
        </div>
      </div>
    );
  };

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
      <div className={`sticky top-0 z-40 bg-cockpit-panel/65 backdrop-blur-2xl px-4 lg:hidden py-3 shadow-[0_10px_30px_rgba(0,0,0,0.14)] ${mobileMode === 'switcher' ? 'hidden' : ''}`}>
        <div className="flex flex-col gap-2">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
            <h1 className="text-xl font-bold flex items-center gap-2 leading-none whitespace-nowrap">
              <VectorMark className="h-6 w-6 text-cockpit-glow" />
              <span className="whitespace-nowrap bg-gradient-to-r from-cockpit-glow to-aviation-400 bg-clip-text text-transparent">
                Vector
              </span>
            </h1>
            <p className="text-[10px] text-gray-500 ml-7">{cards.length} cards &middot; {filteredCards.length} showing</p>
            </div>
            <button
              onClick={() => generateCard(activeSubject)}
              disabled={generating}
              className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 bg-aviation-600 rounded-full text-xs font-semibold hover:bg-aviation-500 disabled:opacity-50"
            >
              {generating ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
              <span className="hidden sm:inline">Generate</span>
            </button>
          </div>

          <div className="-mx-1 px-1 flex items-center gap-2 overflow-x-auto hide-scrollbar pb-0.5">
            <button
              onClick={() => navigate('/my-pdfs')}
              className="shrink-0 flex items-center gap-2 px-3.5 py-1.5 bg-cockpit-card border border-cockpit-border rounded-full text-xs font-semibold hover:border-cockpit-glow whitespace-nowrap"
              title="Upload & practice from your PDFs"
            >
              <Upload size={14} /> <span>PDFs</span>
            </button>
            <button
              onClick={() => navigate('/materials')}
              className="shrink-0 flex items-center gap-2 px-3.5 py-1.5 bg-cockpit-card border border-cockpit-border rounded-full text-xs font-semibold hover:border-cockpit-glow whitespace-nowrap"
              title="Study materials"
            >
              <BookOpen size={14} /> <span>Notes</span>
            </button>
            <button
              onClick={() => navigate('/create-card')}
              className="shrink-0 flex items-center gap-2 px-3.5 py-1.5 bg-cockpit-card border border-cockpit-border rounded-full text-xs font-semibold hover:border-cockpit-glow whitespace-nowrap"
              title="Create card from your material"
            >
              <FileText size={14} /> <span>Create</span>
            </button>
          </div>
        </div>

        {/* Subject filter pills */}
        <div className="flex gap-2 mt-3 overflow-x-auto hide-scrollbar pb-1">
          {SUBJECTS.map(s => (
            <button
              key={s}
              onClick={() => setActiveSubject(s)}
              className={`shrink-0 min-w-max px-4 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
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
              <VectorMark className="h-7 w-7 text-cockpit-glow" />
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

        <div className="hidden lg:block">
          <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
            {filteredCards.map(card => (
              <ConceptCard
                key={card.id}
                card={card}
                className="mb-0"
                onOpen={(c) => setActiveCard(c)}
                onQuiz={(c) => navigate(`/quiz?topic=${encodeURIComponent(c.title)}&subject=${encodeURIComponent(c.subject)}`)}
                onOpenPdf={(c) => openPdf(c.pdfId)}
              />
            ))}
          </div>
        </div>

        <div className="lg:hidden">
          {mobileDeck.length > 0 && mobileMode === 'deck' && (
            <div className="relative w-full mx-auto" style={{ height: 520 }}>
              <div className="absolute inset-0">
                {mobileDeck.slice(0, 3).reverse().map((card, i, arr) => {
                  const order = arr.length - 1 - i;
                  const depth = order;
                  const y = depth * 10;
                  const s = 1 - depth * 0.03;
                  const o = 1 - depth * 0.12;
                  const z = 10 - depth;
                  const isTop = depth === 0;
                  const topTransform = `translate3d(${deckDx}px, ${y}px, 0) rotate(${deckDx / 28}deg) scale(${s})`;
                  const restTransform = `translate3d(0, ${y}px, 0) scale(${s})`;
                  const transition = deckPhase === 'drag' ? 'none' : 'transform 180ms ease-out';
                  return (
                    <div
                      key={card.id}
                      className="absolute inset-x-0 top-0"
                      style={{
                        zIndex: z,
                        opacity: o,
                        transform: isTop ? topTransform : restTransform,
                        transition,
                      }}
                      onPointerDown={isTop ? onDeckPointerDown : undefined}
                      onPointerMove={isTop ? onDeckPointerMove : undefined}
                      onPointerUp={isTop ? onDeckPointerUp : undefined}
                      onPointerCancel={isTop ? onDeckPointerUp : undefined}
                    >
                      <ConceptCard
                        card={card}
                        className="mb-0"
                        onOpen={() => {}}
                        onQuiz={(c) => navigate(`/quiz?topic=${encodeURIComponent(c.title)}&subject=${encodeURIComponent(c.subject)}`)}
                        onOpenPdf={(c) => openPdf(c.pdfId)}
                      />
                    </div>
                  );
                })}
                {showDeckHint && (
                  <div className="absolute inset-0 pointer-events-none">
                    <div className="absolute left-1/2 -translate-x-1/2 bottom-4 w-[92%]">
                      <div className="rounded-2xl border border-cockpit-border bg-[rgb(var(--overlay)/0.06)] backdrop-blur-xl px-4 py-3">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[rgb(var(--text-primary))] truncate">Tap a card to expand</p>
                            <p className="text-[10px] text-[rgb(var(--text-muted))] truncate">Swipe left/right to cycle the deck</p>
                          </div>
                          <div className="relative h-10 w-10 shrink-0">
                            <div className="absolute inset-0 rounded-2xl bg-cockpit-glow/10 animate-pulse" />
                            <div className="absolute inset-0 rounded-2xl bg-cockpit-glow/10 animate-ping" />
                            <div className="absolute inset-0 flex items-center justify-center">
                              <Hand size={20} className="text-cockpit-glow hint-tap" />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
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
        onDelete={deleteCard}
        onQuiz={(c) => navigate(`/quiz?topic=${encodeURIComponent(c.title)}&subject=${encodeURIComponent(c.subject)}`)}
        onOpenPdf={(c) => openPdf(c.pdfId)}
      />

      {mobileDeck.length > 0 && mobileMode === 'switcher' && (
        <div className="fixed inset-x-0 top-0 bottom-20 z-40 lg:hidden bg-cockpit-dark">
          <div className="h-full flex flex-col">
            <div className="px-4 pt-4 pb-3 bg-cockpit-panel/65 backdrop-blur-2xl border-b border-cockpit-border">
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setMobileMode('deck')}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-gray-200"
                >
                  <ChevronLeft size={16} className="text-gray-400" />
                  Back to deck
                </button>
                <p className="text-[10px] text-gray-500">{switcherActiveIndex + 1} / {mobileDeck.length}</p>
              </div>
            </div>

            <div className="flex-1 min-h-0 px-3 pt-3">
              <div
                className="relative h-full touch-none select-none"
                onPointerDown={onSwitcherPointerDown}
                onPointerMove={onSwitcherPointerMove}
                onPointerUp={onSwitcherPointerUp}
                onPointerCancel={onSwitcherPointerUp}
              >
                {mobileDeck.map((card, idx) => {
                  const delta = idx - switcherPos;
                  const dist = Math.abs(delta);
                  if (dist > 3.25) return null;
                  const base = -50 + delta * 72;
                  const scale = 1 - Math.min(0.08, dist * 0.04);
                  const opacity = 1 - Math.min(0.28, dist * 0.14);
                  const z = 30 - Math.round(dist * 10);
                  const y = idx === switcherActiveIndex ? switcherDy : 0;
                  return (
                    <div
                      key={card.id}
                      className="absolute top-0 left-1/2 w-[92%] h-full"
                      style={{
                        zIndex: z,
                        opacity,
                        transform: `translateX(${base}%) translateY(${y}px) scale(${scale})`,
                        transition: switcherDragging ? 'none' : 'transform 260ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 220ms ease-out',
                      }}
                      onClickCapture={(e) => {
                        if (idx === switcherActiveIndex) return;
                        e.stopPropagation();
                        setSwitcherIndex(idx);
                        setSwitcherPos(idx);
                      }}
                    >
                      <MobileExpandedCard card={card} />
                    </div>
                  );
                })}
              </div>
            </div>

            <div
              ref={pillWrapRef}
              onScroll={onPillScroll}
              className="px-3 pb-4 pt-2 flex items-center gap-2 overflow-x-auto hide-scrollbar snap-x snap-mandatory"
            >
              {mobileDeck.map((card, idx) => (
                <button
                  key={card.id}
                  type="button"
                  ref={(el) => {
                    if (el) pillRefs.current.set(card.id, el);
                    else pillRefs.current.delete(card.id);
                  }}
                  onClick={() => { setSwitcherIndex(idx); setSwitcherPos(idx); }}
                  className={`snap-center shrink-0 px-4 py-2 rounded-full border text-[10px] font-semibold ${
                    idx === switcherActiveIndex
                      ? 'border-cockpit-glow/40 bg-[rgb(var(--overlay)/0.10)] text-gray-100'
                      : 'border-cockpit-border bg-[rgb(var(--overlay)/0.05)] text-gray-300'
                  }`}
                  title={card.title}
                >
                  <span className="max-w-[220px] truncate block">{card.title}</span>
                </button>
              ))}
            </div>
          </div>
          {showCardGestureHint && (
            <div
              className="absolute inset-0 z-50 flex items-center justify-center p-4"
              onMouseDown={markCardHintSeen}
              onTouchStart={markCardHintSeen}
            >
              <div className="absolute inset-0 bg-black/55" />
              <div className="relative w-full max-w-[360px] rounded-3xl border border-cockpit-border bg-cockpit-card/95 backdrop-blur-xl p-5">
                <p className="text-sm font-extrabold tracking-tight text-[rgb(var(--text-primary))]">Quick gestures</p>
                <p className="mt-1 text-xs text-[rgb(var(--text-muted))]">On the card header/footer:</p>
                <div className="mt-4 space-y-3">
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-cockpit-border bg-[rgb(var(--overlay)/0.05)] px-4 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-2xl border border-cockpit-border bg-[rgb(var(--overlay)/0.06)] flex items-center justify-center shrink-0">
                        <Trash2 size={16} className="text-red-300" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-gray-200 truncate">Swipe up</p>
                        <p className="text-[10px] text-gray-500 truncate">Move to Trash</p>
                      </div>
                    </div>
                    <ChevronUp size={18} className="text-gray-500 shrink-0" />
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-cockpit-border bg-[rgb(var(--overlay)/0.05)] px-4 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-2xl border border-cockpit-border bg-[rgb(var(--overlay)/0.06)] flex items-center justify-center shrink-0">
                        <Bookmark size={16} className="text-cockpit-glow" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-gray-200 truncate">Swipe down</p>
                        <p className="text-[10px] text-gray-500 truncate">Save card</p>
                      </div>
                    </div>
                    <ChevronDown size={18} className="text-gray-500 shrink-0" />
                  </div>
                </div>
                <p className="mt-4 text-[10px] text-gray-500">Tap anywhere to continue</p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
