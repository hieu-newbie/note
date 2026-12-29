import { motion } from 'framer-motion';
import { ExternalLink, Images, ZoomIn } from 'lucide-react';
import { useObjectUrl } from '../../hooks/useObjectUrl';
import type { LightboxImageItem } from '../../types/notebook';
import { formatRelativeTime } from '../../utils/formatters';
import { EASE_SMOOTH, LAYOUT_TRANSITION } from '../../utils/motionPresets';

interface GalleryTileProps {
  item: LightboxImageItem;
  onOpenLightbox: () => void;
  onOpenNote: () => void;
}

function GalleryTile({ item, onOpenLightbox, onOpenNote }: GalleryTileProps) {
  const { url } = useObjectUrl(item.attachmentId);

  return (
    <motion.article
      layout="position"
      initial={{ opacity: 0, y: 6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={LAYOUT_TRANSITION}
      className="group flex flex-col overflow-hidden rounded-2xl border border-stone-200/85 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900"
    >
      <button
        type="button"
        onClick={onOpenLightbox}
        className="relative aspect-[4/3] w-full overflow-hidden bg-stone-100 dark:bg-zinc-800"
        aria-label={`Xem phóng to ảnh ${item.name}`}
      >
        {url ? (
          <img
            src={url}
            alt={item.name}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-stone-400">
            <Images className="h-7 w-7" />
          </div>
        )}
        <span className="glass-hud absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-xl text-white opacity-0 transition group-hover:opacity-100">
          <ZoomIn className="h-4 w-4" />
        </span>
      </button>

      <div className="flex items-center justify-between gap-2 px-3 py-2.5">
        <div className="min-w-0">
          <p className="truncate text-xs font-bold text-stone-800 dark:text-zinc-100">
            {item.noteTitle}
          </p>
          <p className="truncate text-[11px] text-stone-500 dark:text-zinc-400">
            {formatRelativeTime(item.createdAt)}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNote}
          title="Nhảy về ghi chú gốc"
          aria-label={`Mở ghi chú ${item.noteTitle}`}
          className="t-press flex h-9 shrink-0 items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-2.5 text-[11px] font-semibold text-stone-700 hover:border-accent-400 hover:bg-accent-50 hover:text-accent-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:border-accent-500 dark:hover:text-accent-300"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Ghi chú</span>
        </button>
      </div>
    </motion.article>
  );
}

interface FolderPhotoGalleryProps {
  folderTitle: string;
  items: LightboxImageItem[];
  onOpenLightbox: (index: number) => void;
  onOpenNote: (noteId: string) => void;
}

export function FolderPhotoGallery({
  folderTitle,
  items,
  onOpenLightbox,
  onOpenNote,
}: FolderPhotoGalleryProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: EASE_SMOOTH }}
      className="flex h-full flex-col overflow-y-auto bg-[#f4f1ea] px-4 py-6 dark:bg-[#0d0d11] sm:px-8"
    >
      <div className="mx-auto w-full max-w-6xl">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-accent-600 dark:text-accent-400">
              Thư viện ảnh theo thư mục
            </p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-stone-900 dark:text-zinc-50">
              {folderTitle}
            </h2>
          </div>
          <span className="rounded-full border border-stone-200/90 bg-white px-3.5 py-1.5 text-xs font-bold text-stone-700 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
            {items.length} hình ảnh
          </span>
        </header>

        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-stone-300 bg-white/70 px-6 py-20 text-center dark:border-zinc-800 dark:bg-zinc-900/50">
            <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-accent-50 text-accent-600 dark:bg-accent-500/15 dark:text-accent-400">
              <Images className="h-8 w-8" />
            </div>
            <h3 className="mt-4 text-base font-bold text-stone-900 dark:text-zinc-100">
              Thư mục này chưa có hình ảnh nào
            </h3>
            <p className="mt-1.5 max-w-sm text-sm text-stone-500 dark:text-zinc-400">
              Kéo thả ảnh, dán trực tiếp bằng Ctrl+V hoặc bấm nút Chèn ảnh trong
              bất kỳ ghi chú nào để tự động gom ảnh vào đây.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {items.map((item, idx) => (
              <GalleryTile
                key={item.attachmentId}
                item={item}
                onOpenLightbox={() => onOpenLightbox(idx)}
                onOpenNote={() => onOpenNote(item.noteId)}
              />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
