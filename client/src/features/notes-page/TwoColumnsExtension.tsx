import { mergeAttributes, Node } from '@tiptap/core';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    twoColumns: {
      insertTwoColumns: () => ReturnType;
    };
  }
}

export const TwoColumnItemExtension = Node.create({
  name: 'twoColumnItem',
  content: 'block+',
  defining: true,
  isolating: true,

  parseHTML() {
    return [{ tag: 'div[data-type="two-column"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-type': 'two-column',
        class: 'ink-two-column',
      }),
      0,
    ];
  },
});

export const TwoColumnsExtension = Node.create({
  name: 'twoColumns',
  group: 'block',
  content: 'twoColumnItem{2}',
  isolating: true,

  parseHTML() {
    return [{ tag: 'div[data-type="two-columns"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-type': 'two-columns',
        class: 'ink-two-columns',
      }),
      0,
    ];
  },

  addCommands() {
    return {
      insertTwoColumns:
        () =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            content: [
              {
                type: 'twoColumnItem',
                content: [{ type: 'paragraph' }],
              },
              {
                type: 'twoColumnItem',
                content: [{ type: 'paragraph' }],
              },
            ],
          });
        },
    };
  },
});
