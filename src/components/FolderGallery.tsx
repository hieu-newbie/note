import { ExternalLink, Images, Loader2, Maximize2 } from 'lucide-react';
import { useAttachmentUrl } from '../hooks/useAttachmentUrl';
import type { LightboxImageItem } from '../types';
import { formatRelativeTime } from '../utils/format';

interface FolderGalleryProps {
  folderTitle: string;
  items: LightboxImageItem[];
  onOpenLightbox: (index: number) => void;
  onOpenNote: (noteId: string) => void;
}

function GalleryTile({
  item,
  onClick,
  onOpenNote,
}: {
  item: LightboxImageItem;
  onClick: () => void;
  onOpenNote: () => void;
}) {
  const url = useAttachmentUrl(item.attachmentId);

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900">
      <button
        type="button"
        onClick={onClick}
        className="relative aspect-[4/3] w-full overflow-hidden bg-stone-100 dark:bg-zinc-800"
      >
        {url ? (
          <img
            src={url}
            alt={item.caption || item.name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-stone-400">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        )}
        <span className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100">
          <Maximize2 className="h-4 w-4" />
        </span>
      </button>

      <div className="flex items-center justify-between gap-2 px-3 py-2.5">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-stone-800 dark:text-zinc-100">
            {item.noteTitle || 'Ghi chú chưa có tiêu đề'}
          </p>
          <p className="truncate text-[11px] text-stone-400 dark:text-zinc-500">
            {formatRelativeTime(item.createdAt)}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenNote}
          title="Mở ghi chú chứa ảnh này"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-accent-50 hover:text-accent-600 dark:text-zinc-400 dark:hover:bg-accent-500/15 dark:hover:text-accent-500"
        >
          <ExternalLink className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function FolderGallery({
  folderTitle,
  items,
  onOpenLightbox,
  onOpenNote,
}: FolderGalleryProps) {
  if (items.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-8 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-accent-50 text-accent-600 dark:bg-accent-500/15 dark:text-accent-500">
          <Images className="h-8 w-8" />
        </div>
        <h3 className="mt-4 text-base font-bold text-stone-900 dark:text-zinc-100">
          Thư viện ảnh đang trống
        </h3>
        <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-stone-500 dark:text-zinc-400">
          Chưa có hình ảnh nào trong &ldquo;{folderTitle}&rdquo;. Hãy mở một ghi
          chú rồi tải ảnh lên, kéo thả hoặc dán (Ctrl+V) để ảnh xuất hiện tại
          đây.
        </p>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-stone-900 dark:text-zinc-100">
            Thư viện ảnh — {folderTitle}
          </h3>
          <p className="text-xs text-stone-500 dark:text-zinc-400">
            {items.length} ảnh được lưu cục bộ trong IndexedDB
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {items.map((item, idx) => (
          <GalleryTile
            key={item.attachmentId}
            item={item}
            onClick={() => onOpenLightbox(idx)}
            onOpenNote={() => onOpenNote(item.noteId)}
          />
        ))}
      </div>
    </div>
  );
}
