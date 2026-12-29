import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { Expand, ImageOff, Loader2, Trash2 } from 'lucide-react';
import { useObjectUrl } from '../../hooks/useObjectUrl';
import type { ImageSize } from '../../types/notebook';
import type { NotebookImageOptions } from './NotebookImageNode';

const SIZE_LABELS: { id: ImageSize; label: string }[] = [
  { id: 'sm', label: 'Nhỏ' },
  { id: 'md', label: 'Vừa' },
  { id: 'full', label: 'Toàn chiều rộng' },
];

export function NotebookImageView({
  node,
  selected,
  extension,
  updateAttributes,
  deleteNode,
}: NodeViewProps) {
  const attachmentId = (node.attrs.attachmentId as string | null) ?? null;
  const size = ((node.attrs.size as ImageSize) || 'md') as ImageSize;
  const caption = (node.attrs.caption as string) || '';

  const { url, loading, missing } = useObjectUrl(attachmentId);
  const options = extension.options as NotebookImageOptions;

  const widthClass =
    size === 'sm'
      ? 'max-w-[300px]'
      : size === 'md'
        ? 'max-w-[540px]'
        : 'max-w-full';

  const handleOpenLightbox = () => {
    if (attachmentId) {
      options.onOpenLightbox?.(attachmentId, caption || undefined);
    }
  };

  const handleDelete = () => {
    if (attachmentId) {
      options.onRemoveImage?.(attachmentId);
    }
    deleteNode();
  };

  return (
    <NodeViewWrapper
      as="figure"
      className={`group relative mx-auto my-5 w-full ${widthClass}`}
      data-drag-handle=""
    >
      <div
        className={`relative overflow-hidden rounded-2xl border transition ${
          selected
            ? 'border-accent-500 ring-2 ring-accent-500/25'
            : 'border-stone-200/90 dark:border-zinc-800'
        } bg-stone-100/80 dark:bg-zinc-900/80`}
      >
        {loading && (
          <div className="flex h-48 items-center justify-center text-stone-400 dark:text-zinc-500">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        )}

        {!loading && missing && (
          <div className="flex h-40 flex-col items-center justify-center gap-2 px-4 text-center text-xs text-stone-500 dark:text-zinc-400">
            <ImageOff className="h-6 w-6" />
            <span>Không tìm thấy dữ liệu ảnh trong bộ nhớ cục bộ.</span>
          </div>
        )}

        {!loading && url && (
          <img
            src={url}
            alt={caption || 'Ảnh trong ghi chú'}
            onClick={handleOpenLightbox}
            className="block max-h-[540px] w-full cursor-zoom-in object-contain"
          />
        )}

        {/* Thanh điều khiển Liquid Glass nổi cho kích thước / Lightbox / Xóa */}
        <div
          contentEditable={false}
          className={`glass-hud absolute right-2.5 top-2.5 flex flex-wrap items-center gap-1 rounded-xl p-1 text-white transition ${
            selected
              ? 'opacity-100'
              : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
          }`}
        >
          {SIZE_LABELS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => updateAttributes({ size: item.id })}
              className={`t-press rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                size === item.id
                  ? 'bg-accent-500 text-white'
                  : 'text-zinc-200 hover:bg-white/15'
              }`}
            >
              {item.label}
            </button>
          ))}

          <span className="mx-0.5 h-4 w-px bg-white/20" aria-hidden="true" />

          <button
            type="button"
            onClick={handleOpenLightbox}
            title="Phóng to xem ảnh"
            aria-label="Phóng to xem ảnh"
            className="t-press flex h-7 w-7 items-center justify-center rounded-lg text-zinc-100 hover:bg-white/15"
          >
            <Expand className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={handleDelete}
            title="Xóa ảnh này"
            aria-label="Xóa ảnh này"
            className="t-press flex h-7 w-7 items-center justify-center rounded-lg text-rose-300 hover:bg-rose-500/30 hover:text-white"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Chú thích chỉnh sửa được ngay bên dưới ảnh */}
      <figcaption contentEditable={false} className="mt-2">
        <input
          type="text"
          value={caption}
          onChange={(e) => updateAttributes({ caption: e.target.value })}
          placeholder="Nhập chú thích cho bức ảnh..."
          aria-label="Chú thích ảnh"
          className="w-full bg-transparent text-center text-xs italic text-stone-500 outline-none transition placeholder:text-stone-400 focus:text-stone-800 dark:text-zinc-400 dark:placeholder:text-zinc-500 dark:focus:text-zinc-200"
        />
      </figcaption>
    </NodeViewWrapper>
  );
}
