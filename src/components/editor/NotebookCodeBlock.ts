import { CodeBlock } from '@tiptap/extension-code-block';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { NotebookCodeBlockView } from './NotebookCodeBlockView';

/**
 * Mở rộng CodeBlock của Tiptap v3 với giao diện khối mã có bộ chọn ngôn ngữ và nút Sao chép 1 chạm.
 */
export const NotebookCodeBlock = CodeBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer(NotebookCodeBlockView);
  },
});
