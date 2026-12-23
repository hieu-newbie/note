import { mergeAttributes, Node } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import type { ImageSize } from '../../types';
import { NotebookImageView } from './NotebookImageView';

export interface NotebookImageOptions {
  onOpenLightbox?: (attachmentId: string, caption?: string) => void;
  onRemoveAttachment?: (attachmentId: string) => void;
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    notebookImage: {
      insertNotebookImage: (attrs: {
        attachmentId: string;
        size?: ImageSize;
        caption?: string;
      }) => ReturnType;
    };
  }
}

/**
 * Node ảnh tùy biến cho Tiptap: chỉ lưu `attachmentId`, `size` và `caption` trong HTML
 * thay vì nhúng Base64 nặng vào nội dung ghi chú.
 */
export const NotebookImageNode = Node.create<NotebookImageOptions>({
  name: 'notebookImage',
  group: 'block',
  atom: true,
  draggable: true,

  addOptions() {
    return {
      onOpenLightbox: undefined,
      onRemoveAttachment: undefined,
    };
  },

  addAttributes() {
    return {
      attachmentId: {
        default: null,
        parseHTML: (el) => el.getAttribute('data-attachment-id'),
        renderHTML: (attrs) =>
          attrs.attachmentId
            ? { 'data-attachment-id': attrs.attachmentId }
            : {},
      },
      size: {
        default: 'md',
        parseHTML: (el) => (el.getAttribute('data-size') as ImageSize) || 'md',
        renderHTML: (attrs) => ({ 'data-size': attrs.size || 'md' }),
      },
      caption: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-caption') || '',
        renderHTML: (attrs) => ({ 'data-caption': attrs.caption || '' }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'figure[data-notebook-image="true"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'figure',
      mergeAttributes(HTMLAttributes, { 'data-notebook-image': 'true' }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(NotebookImageView);
  },

  addCommands() {
    return {
      insertNotebookImage:
        (attrs) =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs: {
              attachmentId: attrs.attachmentId,
              size: attrs.size ?? 'md',
              caption: attrs.caption ?? '',
            },
          });
        },
    };
  },
});
