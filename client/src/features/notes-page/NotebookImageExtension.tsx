import Image from '@tiptap/extension-image';
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import { AlignCenter, AlignLeft, AlignRight, Trash2 } from 'lucide-react';

type ImageAlign = 'left' | 'center' | 'right';

const SIZE_MAP: Record<string, string> = {
  '160px': '28%',
  '240px': '40%',
  '360px': '52%',
};

function NotebookImageView({
  node,
  updateAttributes,
  deleteNode,
  selected,
  editor,
  getPos,
}: NodeViewProps) {
  const src = String(node.attrs.src ?? '');
  const alt = String(node.attrs.alt ?? 'Note image');
  const align = (node.attrs.align as ImageAlign | undefined) ?? 'left';
  const rawWidth = (node.attrs.width as string | undefined) ?? '40%';
  const width = SIZE_MAP[rawWidth] ?? rawWidth;
  const editable = editor.isEditable;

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
        attrs: { kind: 'image', src, align: side, width: width === '75%' ? '40%' : width },
        content: [{ type: 'paragraph' }],
      })
      .run();
  };

  return (
    <NodeViewWrapper
      as="div"
      className={`notebook-media-float relative group/img select-none block ${alignClass} ${
        selected ? 'ring-2 ring-ink-blue rounded-lg' : ''
      }`}
      style={{ width: align === 'center' ? '75%' : width, maxWidth: '100%' }}
    >
      <img
        src={src}
        alt={alt}
        draggable={false}
        className="w-full h-auto rounded-lg shadow-sm border border-black/10 block"
      />

      {editable && (
        <div
          contentEditable={false}
          className="absolute top-1.5 right-1.5 z-10 flex items-center gap-0.5 rounded-md border border-[var(--border-soft)] bg-[#fffdf8]/95 px-1 py-0.5 shadow-md opacity-0 group-hover/img:opacity-100 transition-opacity"
        >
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
            title="Remove image"
            onClick={deleteNode}
            className="rounded p-1 text-red-700 hover:bg-red-50"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      )}
    </NodeViewWrapper>
  );
}

export const NotebookImageExtension = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      align: {
        default: 'left',
        parseHTML: (element) => element.getAttribute('data-align') || 'left',
        renderHTML: (attributes) => ({ 'data-align': attributes.align }),
      },
      width: {
        default: '240px',
        parseHTML: (element) => element.getAttribute('data-width') || '240px',
        renderHTML: (attributes) => ({ 'data-width': attributes.width }),
      },
    };
  },
  addNodeView() {
    return ReactNodeViewRenderer(NotebookImageView);
  },
});
