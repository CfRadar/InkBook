import { useRef, useState } from 'react';
import { Excalidraw, exportToSvg } from '@excalidraw/excalidraw';
import '@excalidraw/excalidraw/index.css';
import { Check, X } from 'lucide-react';

interface ExcalidrawScene {
  elements?: unknown[];
  appState?: Record<string, unknown>;
  files?: Record<string, unknown>;
}

interface ExcalidrawModalProps {
  initialScene: Record<string, unknown>;
  onSave: (scene: Record<string, unknown>, svgPreview: string) => void;
  onClose: () => void;
}

export default function ExcalidrawModal({
  initialScene,
  onSave,
  onClose,
}: ExcalidrawModalProps) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const apiRef = useRef<any>(null);
  const [saving, setSaving] = useState(false);

  const parsed = initialScene as ExcalidrawScene;

  const handleDone = async () => {
    const api = apiRef.current;
    if (!api) {
      onClose();
      return;
    }

    setSaving(true);
    try {
      const elements = api.getSceneElements();
      const appState = api.getAppState();
      const files = api.getFiles();

      const svg = await exportToSvg({
        elements,
        appState: {
          ...appState,
          exportBackground: false,
          viewBackgroundColor: 'transparent',
        },
        files,
      });

      svg.style.width = '100%';
      svg.style.height = '100%';
      const svgPreview = svg.outerHTML;

      onSave(
        {
          elements,
          appState: {
            viewBackgroundColor: 'transparent',
            currentItemStrokeColor: appState.currentItemStrokeColor ?? '#1a1a1a',
          },
          files,
        },
        svgPreview,
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6"
    >
      <div className="w-full max-w-5xl h-[82vh] flex flex-col rounded-xl border border-[var(--border-soft)] bg-[#fffdf8] shadow-2xl overflow-hidden">
        <div className="shrink-0 flex items-center justify-between border-b border-[var(--border-soft)] bg-[#f4ede0] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="ink-text text-xl font-bold text-ink-blue">Drawing Frame</span>
            <span className="font-ui text-xs text-neutral-500">
              Black &amp; blue ink ready • transparent paper background
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-soft)] bg-white px-3 py-1 font-ui text-xs text-neutral-700 hover:bg-neutral-50"
            >
              <X className="h-3.5 w-3.5" /> Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleDone()}
              className="inline-flex items-center gap-1 rounded-md bg-[var(--cover-bg)] px-3.5 py-1 font-ui text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
            >
              <Check className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Done'}
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 paper-plain">
          <Excalidraw
            excalidrawAPI={(api) => {
              apiRef.current = api;
            }}
            initialData={{
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              elements: (parsed.elements ?? []) as any,
              appState: {
                viewBackgroundColor: 'transparent',
                currentItemStrokeColor: '#1a1a1a',
                ...(parsed.appState ?? {}),
              },
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              files: (parsed.files ?? {}) as any,
            }}
          />
        </div>
      </div>
    </div>
  );
}
