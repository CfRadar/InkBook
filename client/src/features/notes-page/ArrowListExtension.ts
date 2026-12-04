import BulletList from '@tiptap/extension-bullet-list';

export const ArrowListExtension = BulletList.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      arrow: {
        default: false,
        parseHTML: (element) => element.getAttribute('data-arrow') === 'true',
        renderHTML: (attributes) => (attributes.arrow ? { 'data-arrow': 'true' } : {}),
      },
    };
  },
});
