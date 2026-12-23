import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { Loader2, Maximize2, Trash2 } from 'lucide-react';
import { useAttachmentUrl } from '../../hooks/useAttachmentUrl';
import type { ImageSize } from '../../types';
import type { NotebookImageOptions } from './NotebookImageNode';

const SIZE_CLASSES: Record<ImageSize, string> = {
  sm: 'max-w-[280px]',
  md: 'max-w-[540px]',
  full: 'max-w-full w-full',
};

const SIZE_LABELS: { id: ImageSize; label: string }[] = [
  { id: 'sm', label: 'Nhỏ' },
  { id: 'md', label: 'Vừa' },
  { id: 'full', label: 'Toàn chiều rộng' },
];

export function NotebookImageView({
  node,
  selected,
  updateAttributes,
  deleteNode,
  extension,
}: NodeViewProps) {
  const attachmentId = node.attrs.attachmentId as string | null;
  const size = (node.attrs.size as ImageSize) || 'md';
  const caption = (node.attrs.caption as string) || '';

  const imageUrl = useAttachmentUrl(attachmentId);
  const options = extension.options as NotebookImageOptions;

  const handleOpenLightbox = () => {
    if (!attachmentId) return;
    options.onOpenLightbox?.(attachmentId, caption);
  };

  const handleDelete = () => {
    const idToDelete = attachmentId;
    deleteNode();
    if (idToDelete) {
      options.onRemoveAttachment?.(idToDelete);
    }
  };

  return (
    <NodeViewWrapper className="my-5 flex flex-col items-center">
      <div
        className={`group relative overflow-hidden rounded-2xl border transition-all ${SIZE_CLASSES[size]} ${
          selected
            ? 'border-accent-500 ring-2 ring-accent-500/25'
            : 'border-stone-200/90 dark:border-zinc-800'
        }`}
      >
        {/* Thanh điều khiển kích thước & phóng to/xóa khi di chuột hoặc đang chọn */}
        <div
          contentEditable={false}
          className={`absolute left-2 right-2 top-2 z-10 flex flex-wrap items-center justify-between gap-1.5 rounded-xl bg-zinc-950/75 px-2 py-1.5 text-white backdrop-blur-md transition-opacity ${
            selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          <div className="flex items-center gap-1">
            {SIZE_LABELS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => updateAttributes({ size: item.id })}
                className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                  size === item.id
                    ? 'bg-accent-600 text-white'
                    : 'text-zinc-200 hover:bg-white/15'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleOpenLightbox}
              title="Xem phóng to toàn màn hình"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-200 transition-colors hover:bg-white/15 hover:text-white"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleDelete}
              title="Xóa ảnh khỏi ghi chú"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-200 transition-colors hover:bg-rose-600 hover:text-white"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Ảnh chính lấy từ IndexedDB */}
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={caption || 'Ảnh trong ghi chú'}
            onClick={handleOpenLightbox}
            className="block max-h-[560px] w-full cursor-zoom-in bg-stone-100 object-contain dark:bg-zinc-900"
          />
        ) : (
          <div className="flex h-44 w-72 items-center justify-center bg-stone-100 text-stone-400 dark:bg-zinc-900 dark:text-zinc-500">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        )}

        {/* Chú thích bên dưới ảnh */}
        <div
          contentEditable={false}
          className="border-t border-stone-200/70 bg-stone-50/90 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900/90"
        >
          <input
            type="text"
            value={caption}
            onChange={(e) => updateAttributes({ caption: e.target.value })}
            placeholder="Thêm chú thích cho ảnh..."
            className="w-full bg-transparent text-center text-xs text-stone-600 placeholder:text-stone-400 focus:outline-none dark:text-zinc-300 dark:placeholder:text-zinc-500"
          />
        </div>
      </div>
    </NodeViewWrapper>
  );
}
