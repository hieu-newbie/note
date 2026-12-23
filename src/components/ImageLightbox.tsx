import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { db } from '../db/database';
import { useAttachmentUrl } from '../hooks/useAttachmentUrl';
import type { LightboxImageItem } from '../types';
import { formatFullDateTime } from '../utils/format';

interface ImageLightboxProps {
  items: LightboxImageItem[];
  currentIndex: number | null;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
}

export function ImageLightbox({
  items,
  currentIndex,
  onChangeIndex,
  onClose,
}: ImageLightboxProps) {
  const [zoom, setZoom] = useState(1);

  const isOpen =
    currentIndex !== null &&
    currentIndex >= 0 &&
    currentIndex < items.length;
  const activeItem = isOpen ? items[currentIndex] : null;
  const imageUrl = useAttachmentUrl(activeItem?.attachmentId);

  // Reset mức phóng to mỗi khi chuyển ảnh
  useEffect(() => {
    setZoom(1);
  }, [currentIndex]);

  // Hỗ trợ phím tắt: Esc, mũi tên trái/phải, +, -
  useEffect(() => {
    if (!isOpen || currentIndex === null) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && items.length > 1) {
        onChangeIndex((currentIndex - 1 + items.length) % items.length);
      } else if (e.key === 'ArrowRight' && items.length > 1) {
        onChangeIndex((currentIndex + 1) % items.length);
      } else if (e.key === '+' || e.key === '=') {
        setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))));
      } else if (e.key === '-') {
        setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, currentIndex, items.length, onChangeIndex, onClose]);

  if (!isOpen || !activeItem || currentIndex === null) return null;

  const handlePrev = () => {
    onChangeIndex((currentIndex - 1 + items.length) % items.length);
  };

  const handleNext = () => {
    onChangeIndex((currentIndex + 1) % items.length);
  };

  const handleDownload = async () => {
    const record = await db.attachments.get(activeItem.attachmentId);
    if (!record) return;

    let downloadUrl: string;
    let shouldRevoke = false;

    if (typeof record.data === 'string') {
      downloadUrl = record.data;
    } else {
      downloadUrl = URL.createObjectURL(record.data);
      shouldRevoke = true;
    }

    try {
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = record.name || 'anh-so-tay.jpg';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      if (shouldRevoke) {
        window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex animate-fade-in flex-col bg-zinc-950/95 text-white backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Xem ảnh phóng to"
    >
      {/* Thanh điều khiển phía trên */}
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">
            {activeItem.noteTitle || 'Ghi chú chưa có tiêu đề'}
          </p>
          <p className="truncate text-xs text-zinc-400">
            {currentIndex + 1} / {items.length} • {activeItem.name} •{' '}
            {formatFullDateTime(activeItem.createdAt)}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))
            }
            title="Thu nhỏ (-)"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white transition-colors hover:bg-white/20"
          >
            <ZoomOut className="h-4 w-4" />
          </button>

          <span className="min-w-[52px] text-center text-xs font-semibold text-zinc-200">
            {Math.round(zoom * 100)}%
          </span>

          <button
            type="button"
            onClick={() =>
              setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))
            }
            title="Phóng to (+)"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white transition-colors hover:bg-white/20"
          >
            <ZoomIn className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setZoom(1)}
            title="Đặt lại kích thước 100%"
            className="hidden h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white transition-colors hover:bg-white/20 sm:flex"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleDownload}
            title="Tải ảnh về máy"
            className="flex h-10 items-center gap-1.5 rounded-xl bg-accent-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-accent-700"
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">Tải về</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            title="Đóng (Esc)"
            aria-label="Đóng trình xem ảnh"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white transition-colors hover:bg-rose-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Khu vực hiển thị ảnh chính */}
      <div
        className="relative flex flex-1 items-center justify-center overflow-auto p-4 sm:p-8"
        onClick={onClose}
      >
        {items.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handlePrev();
            }}
            aria-label="Ảnh trước"
            className="fixed left-3 top-1/2 z-20 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md transition-all hover:bg-black/80 sm:left-6"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}

        <div
          className="flex items-center justify-center"
          onClick={(e) => e.stopPropagation()}
        >
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={activeItem.caption || activeItem.name}
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: 'center center',
              }}
              className="max-h-[78vh] max-w-[88vw] rounded-xl object-contain shadow-2xl transition-transform duration-150"
            />
          ) : (
            <Loader2 className="h-8 w-8 animate-spin text-zinc-400" />
          )}
        </div>

        {items.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleNext();
            }}
            aria-label="Ảnh tiếp theo"
            className="fixed right-3 top-1/2 z-20 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md transition-all hover:bg-black/80 sm:right-6"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        )}
      </div>

      {/* Thanh chú thích phía dưới */}
      {activeItem.caption && (
        <div className="border-t border-white/10 bg-black/40 px-6 py-3 text-center text-sm text-zinc-200">
          {activeItem.caption}
        </div>
      )}
    </div>
  );
}
