import { Suspense, lazy, useState } from 'react';
import { Node, mergeAttributes } from '@tiptap/core';
import {
  NodeViewContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type NodeViewProps,
} from '@tiptap/react';
import { AlignCenter, AlignLeft, AlignRight, Pencil, PictureInPicture2, Trash2 } from 'lucide-react';
import { useUIStore } from '../../app/ui-store';

const ExcalidrawModal = lazy(() => import('../drawing/ExcalidrawModal'));

type MediaAlign = 'left' | 'right' | 'stack';

function MediaRowView({
  node,
  updateAttributes,
  deleteNode,
  selected,
  editor,
  getPos,
}: NodeViewProps) {
  const kind = (node.attrs.kind as 'image' | 'drawing' | 'video' | undefined) ?? 'image';
  const src = String(node.attrs.src ?? '');
  const scene = (node.attrs.scene as Record<string, unknown> | undefined) ?? {
    elements: [],
    appState: { viewBackgroundColor: 'transparent' },
  };
  const svgPreview = (node.attrs.svgPreview as string | undefined) ?? '';
  const align = (node.attrs.align as MediaAlign | undefined) ?? 'left';
  const width = (node.attrs.width as string | undefined) ?? '40%';
  const editable = editor.isEditable;

  const [editingDrawing, setEditingDrawing] = useState(false);

  const widthClass =
    width === '28%'
      ? 'sm:w-[28%]'
      : width === '52%'
        ? 'sm:w-[52%]'
        : 'sm:w-[40%]';

  const containerLayout =
    align === 'stack'
      ? 'flex flex-col gap-3'
      : align === 'right'
        ? 'flex flex-col sm:flex-row-reverse gap-4 items-start'
        : 'flex flex-col sm:flex-row gap-4 items-start';

  return (
    <NodeViewWrapper
      as="div"
      className={`my-2 rounded-lg p-1.5 transition-colors ${containerLayout} ${
        selected ? 'ring-2 ring-ink-blue/50 bg-black/[0.02]' : ''
      }`}
    >
      {/* Media Column */}
      <div
        contentEditable={false}
        className={`relative group/media w-full shrink-0 select-none ${
          align === 'stack' ? 'sm:w-[75%] sm:mx-auto' : widthClass
        }`}
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (editable && kind === 'drawing') setEditingDrawing(true);
        }}
      >
        {kind === 'image' ? (
          <img
            src={src}
            alt="Note media"
            draggable={false}
            className="w-full h-auto rounded-lg shadow-sm border border-black/10 block"
          />
        ) : kind === 'video' ? (
          <div className="relative w-full aspect-video rounded-lg overflow-hidden shadow-sm border border-black/15 bg-black">
            <iframe
              src={src}
              title="YouTube video"
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : (
          <div className="w-full min-h-[120px] rounded-lg border border-dashed border-ink-blue/30 bg-white/40 p-1.5 flex items-center justify-center">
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
        )}

        {(editable || kind === 'video') && (
          <div className="absolute top-1.5 right-1.5 z-10 flex items-center gap-0.5 rounded-md border border-[var(--border-soft)] bg-[#fffdf8]/95 px-1 py-0.5 shadow-md opacity-0 group-hover/media:opacity-100 transition-opacity">
            {kind === 'video' && (
              <button
                type="button"
                title="Open in floating window"
                onClick={() => useUIStore.getState().openFloatingVideo(src)}
                className="rounded p-1 text-red-600 hover:bg-red-50"
              >
                <PictureInPicture2 className="h-3 w-3" />
              </button>
            )}
            {editable && kind === 'drawing' && (
              <button
                type="button"
                title="Edit drawing"
                onClick={() => setEditingDrawing(true)}
                className="rounded p-1 text-ink-blue hover:bg-black/5"
              >
                <Pencil className="h-3 w-3" />
              </button>
            )}
            {editable && (
              <>
                <button
                  type="button"
                  title="Media Left, Text Right"
                  onClick={() => updateAttributes({ align: 'left' })}
                  className={`rounded p-1 ${align === 'left' ? 'bg-[#d6e6fa] text-ink-blue' : 'text-neutral-600 hover:bg-black/5'}`}
                >
                  <AlignLeft className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title="Stacked (Media Top, Text Below)"
                  onClick={() => updateAttributes({ align: 'stack' })}
                  className={`rounded p-1 ${align === 'stack' ? 'bg-[#d6e6fa] text-ink-blue' : 'text-neutral-600 hover:bg-black/5'}`}
                >
                  <AlignCenter className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title="Media Right, Text Left"
                  onClick={() => updateAttributes({ align: 'right' })}
                  className={`rounded p-1 ${align === 'right' ? 'bg-[#d6e6fa] text-ink-blue' : 'text-neutral-600 hover:bg-black/5'}`}
                >
                  <AlignRight className="h-3 w-3" />
                </button>
                {align !== 'stack' && (
                  <>
                    <span className="mx-0.5 h-3 w-px bg-neutral-300" />
                    {(['28%', '40%', '52%'] as const).map((sz, idx) => (
                      <button
                        key={sz}
                        type="button"
                        title={`Size ${idx === 0 ? 'Small' : idx === 1 ? 'Medium' : 'Large'}`}
                        onClick={() => updateAttributes({ width: sz })}
                        className={`rounded px-1 font-ui text-[10px] font-bold ${
                          width === sz
                            ? 'bg-[#d6e6fa] text-ink-blue'
                            : 'text-neutral-600 hover:bg-black/5'
                        }`}
                      >
                        {idx === 0 ? 'S' : idx === 1 ? 'M' : 'L'}
                      </button>
                    ))}
                  </>
                )}
                <button
                  type="button"
                  title="Remove media row"
                  onClick={deleteNode}
                  className="rounded p-1 text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Paired Text Column (always stays paired with this media) */}
      <div
        onClick={(e) => {
          e.stopPropagation();
          if (!editable) return;
          const pos = typeof getPos === 'function' ? getPos() : null;
          if (typeof pos === 'number') {
            editor.chain().focus(pos + 2).run();
          }
        }}
        className={`flex-1 min-w-0 w-full rounded-md px-2.5 py-1.5 min-h-[4.5rem] cursor-text ${
          editable ? 'border border-dashed border-black/15 bg-white/25' : ''
        }`}
      >
        <NodeViewContent className="min-h-[3.5rem] outline-none" />
      </div>

      {editingDrawing && (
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
            onClose={() => setEditingDrawing(false)}
            onSave={(newScene, newSvg) => {
              updateAttributes({ scene: newScene, svgPreview: newSvg });
              setEditingDrawing(false);
            }}
          />
        </Suspense>
      )}
    </NodeViewWrapper>
  );
}

export const MediaRowExtension = Node.create({
  name: 'mediaRow',
  group: 'block',
  content: 'block+',
  isolating: true,

  addAttributes() {
    return {
      kind: { default: 'image' },
      src: { default: '' },
      scene: { default: { elements: [], appState: { viewBackgroundColor: 'transparent' } } },
      svgPreview: { default: '' },
      align: { default: 'left' },
      width: { default: '40%' },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="media-row"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'media-row' }), 0];
  },

  addNodeView() {
    return ReactNodeViewRenderer(MediaRowView);
  },
});
