import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Eye, RotateCcw, X } from 'lucide-react';
import type { QAItem } from '../../types';
import { TipTapBlockEditor } from '../notes-page/TipTapBlockEditor';

interface QuizModalProps {
  items: QAItem[];
  onToggleDone: (id: string) => void;
  onClose: () => void;
}

export function QuizModal({ items, onToggleDone, onClose }: QuizModalProps) {
  const [onlyUnmastered, setOnlyUnmastered] = useState(true);
  const deck = useMemo(() => {
    const filtered = onlyUnmastered ? items.filter((i) => !i.done) : items;
    return filtered.length > 0 ? filtered : items;
  }, [items, onlyUnmastered]);

  const [idx, setIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const safeIdx = Math.min(idx, Math.max(0, deck.length - 1));
  const current = deck[safeIdx];

  const advance = () => {
    setRevealed(false);
    setIdx((prev) => (prev + 1 < deck.length ? prev + 1 : 0));
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === ' ' && !revealed) {
        e.preventDefault();
        setRevealed(true);
      } else if (e.key === '1' && revealed && current) {
        e.preventDefault();
        if (current.done) onToggleDone(current.id);
        advance();
      } else if (e.key === '2' && revealed && current) {
        e.preventDefault();
        if (!current.done) onToggleDone(current.id);
        advance();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl border border-[var(--border-soft)] bg-[#fffdf8] p-5 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-soft)] pb-3">
          <div className="flex items-center gap-3">
            <h2 className="font-ui text-sm font-bold text-ink-black">Active Recall Quiz</h2>
            {deck.length > 0 && (
              <span className="rounded-full bg-[#d6e6fa] px-2 py-0.5 font-ui text-[11px] font-semibold text-ink-blue">
                {safeIdx + 1} / {deck.length}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setOnlyUnmastered((v) => !v);
                setIdx(0);
                setRevealed(false);
              }}
              className={`rounded-md border px-2 py-1 font-ui text-[11px] font-medium ${
                onlyUnmastered
                  ? 'border-amber-400 bg-amber-50 text-amber-800'
                  : 'border-[var(--border-soft)] bg-white text-neutral-600'
              }`}
            >
              {onlyUnmastered ? 'Needs revision first' : 'All cards'}
            </button>
            <button type="button" onClick={onClose} className="rounded p-1 hover:bg-black/5">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {!current ? (
          <p className="py-10 text-center font-ui text-xs text-neutral-500">
            Add some questions first to start quizzing.
          </p>
        ) : (
          <div className="space-y-3">
            <div
              className="rounded-xl border border-black/10 p-4"
              style={{ backgroundColor: current.question.color }}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-ui text-[10px] font-bold uppercase tracking-wider text-neutral-600">
                  Question {current.tag ? `· ${current.tag}` : ''}
                </span>
                {current.done && (
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-ui text-[10px] font-semibold text-emerald-800">
                    Mastered
                  </span>
                )}
              </div>
              <TipTapBlockEditor
                key={`quiz-q-${current.id}`}
                content={current.question.content}
                activeInk="black"
                isActive={false}
                editable={false}
                onChange={() => {}}
              />
            </div>

            {revealed ? (
              <div
                className="rounded-xl border border-black/10 p-4 animate-[inkFadeIn_160ms_ease-out]"
                style={{ backgroundColor: current.answer.color }}
              >
                <div className="font-ui text-[10px] font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                  Answer
                </div>
                <TipTapBlockEditor
                  key={`quiz-a-${current.id}`}
                  content={current.answer.content}
                  activeInk="black"
                  isActive={false}
                  editable={false}
                  onChange={() => {}}
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setRevealed(true)}
                className="w-full rounded-xl border border-dashed border-ink-blue/40 bg-[#f7f2e8] py-8 font-ui text-xs font-semibold text-ink-blue hover:bg-[#efe7d8] transition-colors flex items-center justify-center gap-2"
              >
                <Eye className="h-4 w-4" />
                Reveal Answer (Space)
              </button>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-[var(--border-soft)]">
              <span className="font-ui text-[11px] text-neutral-500">
                Shortcuts: Space to reveal · 1 Needs revision · 2 Mastered
              </span>
              {revealed && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (current.done) onToggleDone(current.id);
                      advance();
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 font-ui text-xs font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Needs Revision (1)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!current.done) onToggleDone(current.id);
                      advance();
                    }}
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-3 py-1.5 font-ui text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    <Check className="h-3.5 w-3.5" /> Mastered (2)
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
