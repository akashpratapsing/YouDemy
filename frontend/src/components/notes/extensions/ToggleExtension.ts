import { mergeAttributes, Node } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { ToggleNodeView } from '@/components/notes/extensions/ToggleNodeView';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    toggleBlock: {
      insertToggle: (attrs?: { title?: string; open?: boolean }) => ReturnType;
    };
  }
}

export const ToggleExtension = Node.create({
  name: 'toggleBlock',
  group: 'block',
  content: 'block+',
  defining: true,

  addAttributes() {
    return {
      title: {
        default: 'Toggle section',
        parseHTML: (element) => element.getAttribute('data-title') || 'Toggle section',
        renderHTML: (attributes) => ({ 'data-title': attributes.title }),
      },
      open: {
        default: true,
        parseHTML: (element) => element.getAttribute('data-open') !== 'false',
        renderHTML: (attributes) => ({ 'data-open': String(Boolean(attributes.open)) }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="toggle-block"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'toggle-block' }), 0];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ToggleNodeView);
  },

  addCommands() {
    return {
      insertToggle:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent({
            type: this.name,
            attrs: {
              title: attrs?.title ?? 'Toggle section',
              open: attrs?.open ?? true,
            },
            content: [{ type: 'paragraph' }],
          }),
    };
  },
});
