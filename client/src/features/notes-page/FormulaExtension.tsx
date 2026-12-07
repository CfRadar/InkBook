import { useState } from 'react';
import { createPortal } from 'react-dom';
import { InputRule, Node, mergeAttributes } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import katex from 'katex';
import { Check, Trash2, X } from 'lucide-react';

export const FORMULA_SYMBOLS = [
  { label: 'a/b', insert: '\\frac{a}{b}' },
  { label: '√x', insert: '\\sqrt{x}' },
  { label: 'xⁿ', insert: 'x^{n}' },
  { label: 'xᵢ', insert: 'x_{i}' },
  { label: '∑', insert: '\\sum_{i=1}^{n}' },
  { label: '∫', insert: '\\int_{a}^{b}' },
  { label: 'α', insert: '\\alpha' },
  { label: 'β', insert: '\\beta' },
  { label: 'θ', insert: '\\theta' },
  { label: 'π', insert: '\\pi' },
  { label: '≤', insert: '\\leq' },
  { label: '≠', insert: '\\neq' },
  { label: '→', insert: '\\rightarrow' },
  { label: '∞', insert: '\\infty' },
] as const;

export function renderKatexHtml(latex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(latex || '\\text{empty}', {
      displayMode,
      throwOnError: false,
      strict: false,
    });
  } catch {
    return latex;
  }
}

interface FormulaNodeViewProps extends NodeViewProps {
  displayMode: boolean;
}

function FormulaNodeView({
  node,
  updateAttributes,
  deleteNode,
  selected,
  editor,
  displayMode,
}: FormulaNodeViewProps) {
  const latex = String(node.attrs.latex ?? '');
  const editable = editor.isEditable;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(latex);

  const html = renderKatexHtml(latex, displayMode);

  const saveDraft = () => {
    const trimmed = draft.trim();
    if (trimmed) {
      updateAttributes({ latex: trimmed });
    }
    setEditing(false);
  };

  return (
    <NodeViewWrapper
      as={displayMode ? 'div' : 'span'}
      className={`relative inline-block align-middle ${
        displayMode ? 'block w-full text-center my-2 py-1' : 'mx-0.5 px-1'
      } rounded ${selected ? 'ring-2 ring-ink-blue/50 bg-[#d6e6fa]/30' : ''} ${
        editable ? 'cursor-pointer hover:bg-black/5' : ''
      }`}
      onClick={(e: React.MouseEvent) => {
        if (!editable) return;
        e.stopPropagation();
        setDraft(latex);
        setEditing(true);
      }}
    >
      <span
        contentEditable={false}
        className="select-none"
        dangerouslySetInnerHTML={{ __html: html }}
      />

      {editing &&
        editable &&
        createPortal(
          <div
            contentEditable={false}
            onClick={(e) => e.stopPropagation()}
            className="fixed inset-0 z-[90] flex items-center justify-center bg-black/35 p-4"
          >
          <div className="w-full max-w-md rounded-xl border border-[var(--border-soft)] bg-[#fffdf8] p-4 shadow-2xl space-y-3 text-left">
            <div className="flex items-center justify-between">
              <span className="font-ui text-xs font-bold text-ink-black">
                Edit {displayMode ? 'Block' : 'Inline'} Formula (LaTeX)
              </span>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded p-1 hover:bg-black/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1">
              {FORMULA_SYMBOLS.map((sym) => (
                <button
                  key={sym.label}
                  type="button"
                  onClick={() => setDraft((d) => `${d}${d ? ' ' : ''}${sym.insert}`)}
                  className="rounded border border-[var(--border-soft)] bg-white px-2 py-0.5 font-ui text-xs hover:bg-[#d6e6fa]/40"
                >
                  {sym.label}
                </button>
              ))}
            </div>

            <textarea
              autoFocus
              rows={2}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  saveDraft();
                }
                if (e.key === 'Escape') setEditing(false);
              }}
              placeholder="e.g. E = mc^2 or \frac{a}{b}"
              className="w-full rounded-md border border-[var(--border-soft)] bg-white px-2.5 py-1.5 font-mono text-xs text-ink-black focus:outline-none focus:ring-2 focus:ring-ink-blue/30"
            />

            <div className="rounded-md border border-[var(--border-soft)] bg-[var(--paper-bg)] p-3 text-center min-h-[3rem] flex items-center justify-center overflow-x-auto">
              <span dangerouslySetInnerHTML={{ __html: renderKatexHtml(draft, displayMode) }} />
            </div>

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  deleteNode();
                }}
                className="inline-flex items-center gap-1 rounded px-2 py-1 font-ui text-xs text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="rounded px-3 py-1 font-ui text-xs text-neutral-600 hover:bg-black/5"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveDraft}
                  className="inline-flex items-center gap-1 rounded bg-[var(--cover-bg)] px-3 py-1 font-ui text-xs font-semibold text-white"
                >
                  <Check className="h-3.5 w-3.5" /> Apply
                </button>
              </div>
            </div>
          </div>
        </div>,
          document.body,
        )}
    </NodeViewWrapper>
  );
}

export const FormulaInlineExtension = Node.create({
  name: 'formulaInline',
  inline: true,
  group: 'inline',
  atom: true,

  addAttributes() {
    return {
      latex: { default: '' },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-type="formula-inline"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes, { 'data-type': 'formula-inline' })];
  },

  addNodeView() {
    return ReactNodeViewRenderer((props) => <FormulaNodeView {...props} displayMode={false} />);
  },

  addInputRules() {
    return [
      new InputRule({
        find: /\$([^$\n]+)\$$/,
        handler: ({ state, range, match }) => {
          const latex = match[1]?.trim();
          if (!latex) return null;
          const node = this.type.create({ latex });
          state.tr.replaceWith(range.from, range.to, node);
        },
      }),
    ];
  },
});

export const FormulaBlockExtension = Node.create({
  name: 'formulaBlock',
  group: 'block',
  atom: true,

  addAttributes() {
    return {
      latex: { default: '' },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="formula-block"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'formula-block' })];
  },

  addNodeView() {
    return ReactNodeViewRenderer((props) => <FormulaNodeView {...props} displayMode />);
  },

  addInputRules() {
    return [
      new InputRule({
        find: /\$\$([^$\n]+)\$\$$/,
        handler: ({ state, range, match }) => {
          const latex = match[1]?.trim();
          if (!latex) return null;
          const node = this.type.create({ latex });
          state.tr.replaceWith(range.from, range.to, node);
        },
      }),
    ];
  },
});
