import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import type { ImageSize } from '../../types/notebook';
import { NotebookImageView } from './NotebookImageView';

export interface NotebookImageOptions {
  onOpenLightbox?: (attachmentId: string, caption?: string) => void;
  onRemoveImage?: (attachmentId: string) => void;
}

export interface SetNotebookImageAttrs {
  attachmentId: string;
  size?: ImageSize;
  caption?: string;
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    notebookImage: {
      setNotebookImage: (attrs: SetNotebookImageAttrs) => ReturnType;
    };
  }
}

/**
 * Custom Tiptap v3 Node lưu nhẹ chỉ `attachmentId`, `size` và `caption`.
 * Ảnh nhị phân thực tế nằm trong bảng `attachments` của IndexedDB.
 */
export const NotebookImageNode = Node.create<NotebookImageOptions>({
  name: 'notebookImage',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,

  addOptions() {
    return {
      onOpenLightbox: undefined,
      onRemoveImage: undefined,
    };
  },

  addAttributes() {
    return {
      attachmentId: {
        default: null,
        parseHTML: (el) => el.getAttribute('data-attachment-id'),
        renderHTML: (attrs) =>
          attrs.attachmentId
            ? { 'data-attachment-id': String(attrs.attachmentId) }
            : {},
      },
      size: {
        default: 'md' as ImageSize,
        parseHTML: (el) => {
          const val = el.getAttribute('data-size');
          return val === 'sm' || val === 'md' || val === 'full' ? val : 'md';
        },
        renderHTML: (attrs) => ({
          'data-size': attrs.size || 'md',
        }),
      },
      caption: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-caption') || '',
        renderHTML: (attrs) =>
          attrs.caption ? { 'data-caption': String(attrs.caption) } : {},
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="notebook-image"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, { 'data-type': 'notebook-image' }),
    ];
  },

  addCommands() {
    return {
      setNotebookImage:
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

  addNodeView() {
    return ReactNodeViewRenderer(NotebookImageView);
  },
});
