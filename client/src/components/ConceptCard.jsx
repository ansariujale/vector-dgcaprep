import { useEffect, useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { BookOpen, Bookmark, FileText, Heart, Share2, Sparkles, Trash2, X } from 'lucide-react';

export default function ConceptCard({
  card,
  onQuiz,
  onOpenPdf,
  onOpen,
  className = '',
}) {
  const isPdf = card?.type === 'pdf';

  const handleCardClick = () => {
    if (!card) return;
    onOpen?.(card);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleCardClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleCardClick();
        }
      }}
      className={[
        'break-inside-avoid block w-full align-top mb-6 rounded-3xl overflow-hidden',
        'bg-cockpit-card/95 backdrop-blur-xl border border-[color:rgb(var(--cockpit-border)/0.22)] shadow-none',
        'hover:border-[color:rgb(var(--cockpit-border)/0.30)] transition duration-200 ease-in-out transform hover:scale-[1.02]',
        'focus:outline-none focus:ring-2 focus:ring-cockpit-glow/40',
        className,
      ].join(' ')}
    >
      <div className="flex items-center gap-3 px-5 pt-5 pb-2.5">
        <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 bg-black/10 border border-cockpit-border">
          {isPdf ? (
            <FileText size={16} className="text-red-300" />
          ) : card?.type === 'ai' ? (
            <Sparkles size={16} className="text-cockpit-glow" />
          ) : (
            <BookOpen size={16} className="text-gray-200" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-extrabold tracking-tight text-[rgb(var(--text-primary))] truncate">{card.title}</p>
          <p className="text-xs text-[rgb(var(--text-muted))]">{isPdf ? 'PDF · ' : ''}{card.subject}</p>
        </div>

        {isPdf ? (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onOpenPdf?.(card); }}
            className="px-3 py-1.5 bg-red-500/15 text-red-300 rounded-xl text-xs font-semibold hover:bg-red-500/25"
          >
            Open
          </button>
        ) : (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onQuiz?.(card); }}
            className="px-3 py-1.5 bg-aviation-600/15 text-aviation-300 rounded-xl text-xs font-semibold hover:bg-aviation-600/25"
          >
            Quiz
          </button>
        )}
      </div>

      <div className="px-5 pb-5 card-content relative overflow-hidden min-h-72 max-h-80">
        <ReactMarkdown>{card?.content || ''}</ReactMarkdown>
        <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-cockpit-card/85 to-transparent" />
      </div>
    </div>
  );
}

export function ConceptCardModal({
  card,
  open,
  onClose,
  liked,
  saved,
  onLike,
  onSave,
  onShare,
  onQuiz,
  onOpenPdf,
  onDelete,
}) {
  const [copied, setCopied] = useState(false);
  const isPdf = card?.type === 'pdf';

  const sharePayload = useMemo(() => {
    const title = card?.title || 'Vector';
    const text = card?.content || '';
    return { title, text };
  }, [card?.content, card?.title]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prevOverflow; };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !card) return null;

  const doShare = async () => {
    setCopied(false);
    if (onShare) return onShare(card);
    try {
      if (navigator.share) {
        await navigator.share({ title: sharePayload.title, text: sharePayload.text });
        return;
      }
    } catch {}

    try {
      await navigator.clipboard.writeText(`${sharePayload.title}\n\n${sharePayload.text}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {}
  };

  return (
    <div className="fixed inset-0 z-[100]">
      <div className="absolute inset-0 bg-black/70" onMouseDown={onClose} />
      <div className="absolute inset-0 flex items-center justify-center p-4">
        <div
          className="w-full max-w-3xl max-h-[85vh] overflow-hidden rounded-2xl border border-cockpit-border bg-cockpit-card/85 backdrop-blur-xl"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-cockpit-border">
            <div className="min-w-0">
              <p className="text-sm font-bold truncate">{card.title}</p>
              <p className="text-[10px] text-gray-500 truncate">{isPdf ? 'PDF · ' : ''}{card.subject}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="h-9 w-9 rounded-xl border border-cockpit-border bg-black/10 hover:bg-black/20 flex items-center justify-center text-gray-300"
              aria-label="Close"
            >
              <X size={16} />
            </button>
          </div>

          <div className="px-4 py-4 overflow-y-auto max-h-[calc(85vh-140px)]">
            <div className="card-content">
              <ReactMarkdown>{card?.content || ''}</ReactMarkdown>
            </div>
          </div>

          <div className="px-4 py-3 border-t border-cockpit-border flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onLike?.(card.id)}
                className="px-3 py-2 rounded-xl border border-cockpit-border bg-black/10 hover:bg-black/20 text-xs font-semibold text-gray-200 flex items-center gap-2"
              >
                <Heart size={16} className={liked ? 'fill-red-500 text-red-500' : 'text-gray-300'} />
                {liked ? 'Liked' : 'Like'}
              </button>
              <button
                type="button"
                onClick={() => onSave?.(card.id)}
                className="px-3 py-2 rounded-xl border border-cockpit-border bg-black/10 hover:bg-black/20 text-xs font-semibold text-gray-200 flex items-center gap-2"
              >
                <Bookmark size={16} className={saved ? 'fill-cockpit-glow text-cockpit-glow' : 'text-gray-300'} />
                {saved ? 'Saved' : 'Save'}
              </button>
              <button
                type="button"
                onClick={doShare}
                className="px-3 py-2 rounded-xl border border-cockpit-border bg-black/10 hover:bg-black/20 text-xs font-semibold text-gray-200 flex items-center gap-2"
              >
                <Share2 size={16} className="text-gray-300" />
                {copied ? 'Copied' : 'Share'}
              </button>
              {!!onDelete && (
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
                    onDelete(card);
                  }}
                  className="px-3 py-2 rounded-xl border border-cockpit-border bg-black/10 hover:bg-black/20 text-xs font-semibold text-gray-200 flex items-center gap-2"
                  title="Move to trash"
                >
                  <Trash2 size={16} className="text-gray-300" />
                  Delete
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {isPdf ? (
                <button
                  type="button"
                  onClick={() => onOpenPdf?.(card)}
                  className="px-4 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-xs font-semibold text-red-200"
                >
                  Open PDF
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onQuiz?.(card)}
                  className="px-4 py-2 rounded-xl bg-aviation-600/30 hover:bg-aviation-600/40 text-xs font-semibold text-aviation-100"
                >
                  Quiz
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
