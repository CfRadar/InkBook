import { Keyboard, X } from 'lucide-react';

const SHORTCUTS = [
  ['Ctrl + K', 'Global search'],
  ['Ctrl + Enter', 'New block below'],
  ['Alt + 1 / 2 / 3 / 4', 'Black / Blue / Red / Green pen'],
  ['Ctrl + D', 'Duplicate active block'],
  ['Ctrl + \\', 'Toggle left hierarchy sidebar'],
  ['Ctrl + Shift + \\', 'Toggle right Q&A panel'],
  ['Ctrl + Z / Y', 'Undo / Redo'],
  ['Del', 'Delete selected floating item'],
  ['Shift + Resize', 'Lock aspect ratio on image/drawing'],
  ['?', 'Show this shortcuts help'],
];

export function ShortcutsModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-[var(--border-soft)] bg-[#fffdf8] p-5 shadow-2xl space-y-3"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-ink-blue" />
            <h2 className="font-ui text-sm font-bold text-ink-black">Keyboard Shortcuts</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-black/5">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="divide-y divide-[var(--border-soft)]">
          {SHORTCUTS.map(([keys, desc]) => (
            <div key={keys} className="flex items-center justify-between py-1.5 font-ui text-xs">
              <span className="text-neutral-700">{desc}</span>
              <kbd className="rounded border border-[var(--border-soft)] bg-[#f4ede0] px-2 py-0.5 font-mono text-[11px] text-ink-black">
                {keys}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
