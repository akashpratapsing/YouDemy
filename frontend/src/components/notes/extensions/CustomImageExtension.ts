import Image from '@tiptap/extension-image';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { ImageNodeView } from '@/components/notes/extensions/ImageNodeView';

export type ImageWidth = 'sm' | 'md' | 'lg' | 'full';
export type ImageAlign = 'left' | 'center' | 'right';

export const CustomImageExtension = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: 'lg',
        parseHTML: (element) => element.getAttribute('data-width') || 'lg',
        renderHTML: (attributes) => ({ 'data-width': attributes.width }),
      },
      align: {
        default: 'center',
        parseHTML: (element) => element.getAttribute('data-align') || 'center',
        renderHTML: (attributes) => ({ 'data-align': attributes.align }),
      },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(ImageNodeView);
  },
}).configure({
  allowBase64: false,
  HTMLAttributes: {
    class: 'rounded-lg',
  },
});
