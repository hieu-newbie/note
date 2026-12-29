import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { db } from '../../db/notebookDb';
import { useObjectUrl } from '../../hooks/useObjectUrl';
import {
  attachmentDataToBlob,
  triggerBlobDownload,
} from '../../services/imagePipeline';
import { getMemoryAttachment } from '../../services/memoryAttachmentStore';
import type { LightboxImageItem } from '../../types/notebook';
import { BACKDROP_VARIANTS, EASE_SMOOTH } from '../../utils/motionPresets';

interface ImageLightboxModalProps {
  items: LightboxImageItem[];
  currentIndex: number | null;
  onChangeIndex: (index: number) => void;
  onOpenNote?: (noteId: string) => void;
  onClose: () => void;
}

const MIN_ZOOM = 50;
const MAX_ZOOM = 300;
const ZOOM_STEP = 25;

export function ImageLightboxModal({
  items,
  currentIndex,
  onChangeIndex,
  onOpenNote,
  onClose,
}: ImageLightboxModalProps) {
  const [zoom, setZoom] = useState(100);
  const isOpen =
    currentIndex !== null && currentIndex >= 0 && currentIndex < items.length;
  const currentItem = isOpen ? items[currentIndex] : null;

  const { url } = useObjectUrl(currentItem?.attachmentId);

  useEffect(() => {
    setZoom(100);
  }, [currentIndex]);

  const goPrev = useCallback(() => {
    if (!isOpen || items.length <= 1 || currentIndex === null) return;
    onChangeIndex((currentIndex - 1 + items.length) % items.length);
  }, [isOpen, items.length, currentIndex, onChangeIndex]);

  const goNext = useCallback(() => {
    if (!isOpen || items.length <= 1 || currentIndex === null) return;
    onChangeIndex((currentIndex + 1) % items.length);
  }, [isOpen, items.length, currentIndex, onChangeIndex]);

  const zoomIn = useCallback(() => {
    setZoom((z) => Math.min(MAX_ZOOM, z + ZOOM_STEP));
  }, []);

  const zoomOut = useCallback(() => {
    setZoom((z) => Math.max(MIN_ZOOM, z - ZOOM_STEP));
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        goPrev();
      } else if (e.key === 'ArrowRight') {
        goNext();
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        zoomIn();
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        zoomOut();
      } else if (e.key === '0') {
        setZoom(100);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, goPrev, goNext, zoomIn, zoomOut]);

  const handleDownload = async () => {
    if (!currentItem) return;
    const record =
      getMemoryAttachment(currentItem.attachmentId) ??
      (await db.attachments.get(currentItem.attachmentId));
    if (!record) return;
    const blob = attachmentDataToBlob(record.data, record.mimeType);
    triggerBlobDownload(blob, record.name || 'hinh-anh.png');
  };

  return (
    <AnimatePresence>
      {isOpen && currentItem && currentIndex !== null && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Trình xem ảnh toàn màn hình"
          variants={BACKDROP_VARIANTS}
          initial="initial"
          animate="animate"
          exit="exit"
          className="fixed inset-0 z-[65] flex flex-col bg-zinc-950/92 backdrop-blur-md"
          onClick={onClose}
        >
          {/* Thanh điều khiển Liquid Glass trên cùng */}
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: EASE_SMOOTH }}
            className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="glass-hud flex min-w-0 items-center gap-3 rounded-2xl px-3.5 py-2 text-white">
              <span className="shrink-0 rounded-lg bg-white/15 px-2 py-0.5 text-xs font-bold">
                {currentIndex + 1} / {items.length}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold sm:text-sm">
                  {currentItem.name}
                </p>
                <p className="truncate text-[11px] text-zinc-300">
                  {currentItem.noteTitle}
                </p>
              </div>
            </div>

            <div className="glass-hud flex items-center gap-1 rounded-2xl p-1.5 text-white">
              <button
                type="button"
                onClick={zoomOut}
                disabled={zoom <= MIN_ZOOM}
                title="Thu nhỏ (-)"
                aria-label="Thu nhỏ"
                className="t-press flex h-10 w-10 items-center justify-center rounded-xl hover:bg-white/15 disabled:opacity-40"
              >
                <ZoomOut className="h-4.5 w-4.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(100)}
                title="Đặt lại 100% (phím 0)"
                className="t-press min-w-[54px] rounded-xl px-2 py-1.5 text-xs font-bold hover:bg-white/15"
              >
                {zoom}%
              </button>
              <button
                type="button"
                onClick={zoomIn}
                disabled={zoom >= MAX_ZOOM}
                title="Phóng to (+)"
                aria-label="Phóng to"
                className="t-press flex h-10 w-10 items-center justify-center rounded-xl hover:bg-white/15 disabled:opacity-40"
              >
                <ZoomIn className="h-4.5 w-4.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(100)}
                title="Khôi phục kích thước gốc"
                aria-label="Khôi phục kích thước gốc"
                className="t-press hidden h-10 w-10 items-center justify-center rounded-xl hover:bg-white/15 sm:flex"
              >
                <RotateCcw className="h-4 w-4" />
              </button>

              <span className="mx-1 h-5 w-px bg-white/20" />

              {onOpenNote && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenNote(currentItem.noteId);
                    onClose();
                  }}
                  title="Đi tới ghi chú gốc"
                  className="t-press hidden h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold hover:bg-white/15 md:flex"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span>Mở ghi chú</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleDownload}
                title="Tải ảnh về máy"
                aria-label="Tải ảnh về máy"
                className="t-press flex h-10 w-10 items-center justify-center rounded-xl hover:bg-white/15"
              >
                <Download className="h-4.5 w-4.5" />
              </button>

              <button
                type="button"
                onClick={onClose}
                title="Đóng (Esc)"
                aria-label="Đóng Lightbox"
                className="t-press flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 hover:bg-rose-500/70"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </motion.div>

          {/* Khu vực hiển thị ảnh chính với hiệu ứng scale(0.96 -> 1) + opacity(0 -> 1) */}
          <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-auto p-4 sm:p-8">
            {items.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goPrev();
                }}
                aria-label="Ảnh trước"
                className="glass-hud t-press fixed left-4 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full text-white hover:bg-white/20"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
            )}

            <AnimatePresence mode="wait">
              {url && (
                <motion.img
                  key={currentItem.attachmentId}
                  src={url}
                  alt={currentItem.caption || currentItem.name}
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: zoom / 100 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.19, ease: EASE_SMOOTH }}
                  onClick={(e) => e.stopPropagation()}
                  style={{ transformOrigin: 'center center' }}
                  className="max-h-full max-w-full rounded-2xl object-contain shadow-2xl"
                />
              )}
            </AnimatePresence>

            {items.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goNext();
                }}
                aria-label="Ảnh tiếp theo"
                className="glass-hud t-press fixed right-4 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full text-white hover:bg-white/20"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            )}
          </div>

          {/* Chú thích / hướng dẫn phím tắt phía dưới */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.18, ease: EASE_SMOOTH }}
            className="flex items-center justify-center px-4 pb-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="glass-hud rounded-2xl px-4 py-2 text-center text-xs text-zinc-200">
              {currentItem.caption ? (
                <span className="font-medium text-white">
                  {currentItem.caption}
                </span>
              ) : (
                <span>
                  Phím tắt: ← / → chuyển ảnh • + / − thu phóng • Esc đóng
                </span>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
