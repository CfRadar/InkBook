import { useState } from 'react';
import { Rnd } from 'react-rnd';
import { GripHorizontal, Maximize2, Minimize2, X } from 'lucide-react';
import { useUIStore } from '../../app/ui-store';

export function YouTubeFloatingPlayer() {
  const floatingVideo = useUIStore((s) => s.floatingVideo);
  const closeFloatingVideo = useUIStore((s) => s.closeFloatingVideo);
  const [minimized, setMinimized] = useState(false);

  if (!floatingVideo) return null;

  const defaultW = typeof window !== 'undefined' ? Math.min(420, window.innerWidth - 24) : 400;
  const defaultX = typeof window !== 'undefined' ? Math.max(12, window.innerWidth - defaultW - 20) : 40;
  const defaultY = 64;

  return (
    <div className="pointer-events-none fixed inset-0 z-40 print:hidden">
      <Rnd
        default={{
          x: defaultX,
          y: defaultY,
          width: defaultW,
          height: minimized ? 38 : Math.round((defaultW * 9) / 16) + 36,
        }}
        size={minimized ? { width: 260, height: 38 } : undefined}
        minWidth={240}
        minHeight={minimized ? 38 : 180}
        bounds="window"
        dragHandleClassName="yt-drag-handle"
        enableResizing={!minimized}
        className="pointer-events-auto rounded-xl border border-[var(--border-soft)] bg-[#fffdf8] shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="yt-drag-handle h-9 shrink-0 bg-[#3b2f2f] text-[#f5efe6] px-2.5 flex items-center justify-between cursor-move select-none">
          <div className="flex items-center gap-1.5 min-w-0">
            <GripHorizontal className="h-3.5 w-3.5 opacity-70 shrink-0" />
            <span className="font-ui text-xs font-semibold truncate">
              {floatingVideo.title || 'YouTube Study Player'}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setMinimized((m) => !m)}
              title={minimized ? 'Expand player' : 'Minimize player'}
              className="rounded p-1 hover:bg-white/15"
            >
              {minimized ? <Maximize2 className="h-3 w-3" /> : <Minimize2 className="h-3 w-3" />}
            </button>
            <button
              type="button"
              onClick={closeFloatingVideo}
              title="Close video"
              className="rounded p-1 hover:bg-red-500/30"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {!minimized && (
          <div className="flex-1 min-h-0 bg-black">
            <iframe
              src={floatingVideo.embedUrl}
              title="YouTube video player"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="w-full h-full border-0"
            />
          </div>
        )}
      </Rnd>
    </div>
  );
}
