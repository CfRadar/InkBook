import { Suspense, lazy, useState } from 'react';
import { Node, mergeAttributes } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import { AlignCenter, AlignLeft, AlignRight, Pencil, Trash2 } from 'lucide-react';

const ExcalidrawModal = lazy(() => import('../drawing/ExcalidrawModal'));

type DrawingAlign = 'left' | 'center' | 'right';

const SIZE_MAP: Record<string, string> = {
  '180px': '28%',
  '260px': '40%',
  '380px': '52%',
};

function NotebookDrawingView({
  node,
  updateAttributes,
  deleteNode,
  selected,
  editor,
  getPos,
}: NodeViewProps) {
  const scene = (node.attrs.scene as Record<string, unknown> | undefined) ?? {
    elements: [],
    appState: { viewBackgroundColor: 'transparent' },
  };
  const svgPreview = (node.attrs.svgPreview as string | undefined) ?? '';
  const align = (node.attrs.align as DrawingAlign | undefined) ?? 'left';
  const rawWidth = (node.attrs.width as string | undefined) ?? '40%';
  const width = SIZE_MAP[rawWidth] ?? rawWidth;
  const editable = editor.isEditable;

  const [editing, setEditing] = useState(false);

  const alignClass =
    align === 'left' ? 'mr-auto my-2' : align === 'right' ? 'ml-auto my-2' : 'mx-auto my-2';

  const convertToSideBySide = (side: 'left' | 'right') => {
    const pos = typeof getPos === 'function' ? getPos() : null;
    if (typeof pos !== 'number') {
      updateAttributes({ align: side });
      return;
    }
    editor
      .chain()
      .focus()
      .deleteRange({ from: pos, to: pos + node.nodeSize })
      .insertContentAt(pos, {
        type: 'mediaRow',
        attrs: {
          kind: 'drawing',
          scene,
          svgPreview,
          align: side,
          width: width === '75%' ? '40%' : width,
        },
        content: [{ type: 'paragraph' }],
      })
      .run();
  };

  return (
    <NodeViewWrapper
      as="div"
      className={`notebook-media-float relative group/drw select-none block ${alignClass} ${
        selected ? 'ring-2 ring-ink-blue rounded-lg' : ''
      }`}
      style={{ width: align === 'center' ? '75%' : width, maxWidth: '100%' }}
      onDoubleClick={(e: React.MouseEvent) => {
        e.stopPropagation();
        if (editable) setEditing(true);
      }}
    >
      <div
        contentEditable={false}
        className="w-full min-h-[120px] rounded-lg border border-dashed border-ink-blue/30 bg-white/40 p-1.5 flex items-center justify-center"
      >
        {svgPreview ? (
          <div
            className="w-full h-full pointer-events-none"
            dangerouslySetInnerHTML={{ __html: svgPreview }}
          />
        ) : (
          <span className="font-ui text-xs text-neutral-500">
            {editable ? 'Double-click to draw' : 'Empty drawing'}
          </span>
        )}
      </div>

      {editable && (
        <div
          contentEditable={false}
          className="absolute top-1.5 right-1.5 z-10 flex items-center gap-0.5 rounded-md border border-[var(--border-soft)] bg-[#fffdf8]/95 px-1 py-0.5 shadow-md opacity-0 group-hover/drw:opacity-100 transition-opacity"
        >
          <button
            type="button"
            title="Edit drawing"
            onClick={() => setEditing(true)}
            className="rounded p-1 text-ink-blue hover:bg-black/5"
          >
            <Pencil className="h-3 w-3" />
          </button>
          <button
            type="button"
            title="Align left (text on right)"
            onClick={() => convertToSideBySide('left')}
            className={`rounded p-1 ${align === 'left' ? 'bg-[#d6e6fa] text-ink-blue' : 'text-neutral-600 hover:bg-black/5'}`}
          >
            <AlignLeft className="h-3 w-3" />
          </button>
          <button
            type="button"
            title="Center"
            onClick={() => updateAttributes({ align: 'center' })}
            className={`rounded p-1 ${align === 'center' ? 'bg-[#d6e6fa] text-ink-blue' : 'text-neutral-600 hover:bg-black/5'}`}
          >
            <AlignCenter className="h-3 w-3" />
          </button>
          <button
            type="button"
            title="Align right (text on left)"
            onClick={() => convertToSideBySide('right')}
            className={`rounded p-1 ${align === 'right' ? 'bg-[#d6e6fa] text-ink-blue' : 'text-neutral-600 hover:bg-black/5'}`}
          >
            <AlignRight className="h-3 w-3" />
          </button>
          <span className="mx-0.5 h-3 w-px bg-neutral-300" />
          {(['28%', '40%', '52%'] as const).map((sz, idx) => (
            <button
              key={sz}
              type="button"
              title={`Size ${idx === 0 ? 'Small' : idx === 1 ? 'Medium' : 'Large'}`}
              onClick={() => updateAttributes({ width: sz })}
              className={`rounded px-1 font-ui text-[10px] font-bold ${
                width === sz ? 'bg-[#d6e6fa] text-ink-blue' : 'text-neutral-600 hover:bg-black/5'
              }`}
            >
              {idx === 0 ? 'S' : idx === 1 ? 'M' : 'L'}
            </button>
          ))}
          <button
            type="button"
            title="Remove drawing"
            onClick={deleteNode}
            className="rounded p-1 text-red-700 hover:bg-red-50"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      )}

      {editing && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
              <div className="rounded-lg bg-white px-5 py-3 font-ui text-sm">
                Loading drawing canvas...
              </div>
            </div>
          }
        >
          <ExcalidrawModal
            initialScene={scene}
            onClose={() => setEditing(false)}
            onSave={(newScene, newSvg) => {
              updateAttributes({ scene: newScene, svgPreview: newSvg });
              setEditing(false);
            }}
          />
        </Suspense>
      )}
    </NodeViewWrapper>
  );
}

export const NotebookDrawingExtension = Node.create({
  name: 'notebookDrawing',
  group: 'block',
  atom: true,

  addAttributes() {
    return {
      scene: {
        default: { elements: [], appState: { viewBackgroundColor: 'transparent' } },
      },
      svgPreview: {
        default: '',
      },
      align: {
        default: 'left',
      },
      width: {
        default: '260px',
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="notebook-drawing"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'notebook-drawing' })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(NotebookDrawingView);
  },
});
