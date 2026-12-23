import { useEffect, useState } from 'react';
import DOMPurify from 'dompurify';
import mammoth from 'mammoth';
import {
  AlertTriangle,
  Download,
  FileText,
  Loader2,
  X,
} from 'lucide-react';
import type { Attachment } from '../types';
import { triggerBlobDownload } from '../utils/exportNote';
import { formatFileSize } from '../utils/format';

interface DocumentPreviewModalProps {
  attachment: Attachment | null;
  onClose: () => void;
}

export function DocumentPreviewModal({
  attachment,
  onClose,
}: DocumentPreviewModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [docxHtml, setDocxHtml] = useState<string | null>(null);

  const isPdf =
    attachment?.name.toLowerCase().endsWith('.pdf') ||
    attachment?.mimeType === 'application/pdf';

  useEffect(() => {
    if (!attachment) {
      setPdfUrl(null);
      setDocxHtml(null);
      setError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    let createdObjectUrl: string | null = null;

    const loadDocument = async () => {
      setLoading(true);
      setError(null);
      setPdfUrl(null);
      setDocxHtml(null);

      try {
        const blob =
          attachment.data instanceof Blob
            ? attachment.data
            : new Blob([attachment.data], { type: attachment.mimeType });

        const buffer = await blob.arrayBuffer();

        if (isPdf) {
          // Kiểm tra chữ ký đầu tệp %PDF- để báo lỗi rõ ràng nếu tệp bị hỏng
          const headerBytes = new Uint8Array(buffer.slice(0, 5));
          const headerText = String.fromCharCode(...headerBytes);
          if (headerText !== '%PDF-') {
            throw new Error(
              'Tệp PDF này bị hỏng hoặc không đúng định dạng PDF tiêu chuẩn.'
            );
          }

          const pdfBlob = new Blob([buffer], { type: 'application/pdf' });
          createdObjectUrl = URL.createObjectURL(pdfBlob);
          if (!cancelled) {
            setPdfUrl(createdObjectUrl);
          }
        } else {
          // Chuyển đổi .docx sang HTML hoàn toàn cục bộ bằng mammoth, sau đó làm sạch bằng DOMPurify
          const result = await mammoth.convertToHtml({ arrayBuffer: buffer });
          const sanitized = DOMPurify.sanitize(result.value, {
            USE_PROFILES: { html: true },
          });
          if (!cancelled) {
            setDocxHtml(
              sanitized.trim() ||
                '<p><em>Tệp Word này hiện không có nội dung văn bản.</em></p>'
            );
          }
        }
      } catch (err) {
        console.error('Lỗi đọc tài liệu đính kèm:', err);
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Không thể đọc tệp tài liệu. Tệp có thể bị hỏng hoặc không đúng định dạng.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadDocument();

    return () => {
      cancelled = true;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [attachment, isPdf]);

  // Nhấn Esc để đóng
  useEffect(() => {
    if (!attachment) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [attachment, onClose]);

  if (!attachment) return null;

  const handleDownload = () => {
    const blob =
      attachment.data instanceof Blob
        ? attachment.data
        : new Blob([attachment.data], { type: attachment.mimeType });
    triggerBlobDownload(blob, attachment.name);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="doc-preview-title"
      onClick={onClose}
    >
      <div
        className="flex h-[88vh] w-full max-w-5xl animate-slide-up flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Thanh tiêu đề modal xem tài liệu */}
        <div className="flex items-center justify-between gap-3 border-b border-stone-200 px-4 py-3 dark:border-zinc-800 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                isPdf
                  ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
                  : 'bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400'
              }`}
            >
              {isPdf ? 'PDF' : 'DOCX'}
            </span>
            <div className="min-w-0">
              <h3
                id="doc-preview-title"
                className="truncate text-sm font-bold text-stone-900 dark:text-zinc-100"
              >
                {attachment.name}
              </h3>
              <p className="text-xs text-stone-500 dark:text-zinc-400">
                {formatFileSize(attachment.size)} • Đọc trực tiếp ngoại tuyến
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleDownload}
              className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-accent-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-accent-700"
            >
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">Tải về</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng xem trước tài liệu"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Nội dung xem trước */}
        <div className="flex-1 overflow-auto bg-stone-100 dark:bg-zinc-950">
          {loading && (
            <div className="flex h-full flex-col items-center justify-center p-8 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-accent-600" />
              <p className="mt-3 text-sm font-medium text-stone-600 dark:text-zinc-300">
                Đang đọc nội dung tài liệu...
              </p>
            </div>
          )}

          {!loading && error && (
            <div className="flex h-full flex-col items-center justify-center p-8 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                <AlertTriangle className="h-7 w-7" />
              </div>
              <h4 className="mt-4 text-base font-bold text-stone-900 dark:text-zinc-100">
                Không thể hiển thị tài liệu này
              </h4>
              <p className="mt-1.5 max-w-md text-sm text-stone-600 dark:text-zinc-400">
                {error}
              </p>
              <button
                type="button"
                onClick={handleDownload}
                className="mt-5 flex min-h-[42px] items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
              >
                <FileText className="h-4 w-4" />
                <span>Tải tệp gốc về máy</span>
              </button>
            </div>
          )}

          {!loading && !error && isPdf && pdfUrl && (
            <iframe
              src={pdfUrl}
              title={attachment.name}
              className="h-full w-full border-0 bg-white"
            />
          )}

          {!loading && !error && !isPdf && docxHtml && (
            <div className="mx-auto my-5 max-w-3xl rounded-2xl border border-stone-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-10">
              <article
                className="prose prose-stone max-w-none text-sm leading-relaxed text-stone-800 dark:text-zinc-200 [&_h1]:mb-3 [&_h1]:mt-5 [&_h1]:text-xl [&_h1]:font-bold [&_h2]:mb-2 [&_h2]:mt-4 [&_h2]:text-lg [&_h2]:font-bold [&_h3]:mb-2 [&_h3]:mt-3 [&_h3]:text-base [&_h3]:font-semibold [&_img]:my-4 [&_img]:max-w-full [&_img]:rounded-xl [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-2.5 [&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-stone-300 [&_td]:p-2 [&_th]:border [&_th]:border-stone-300 [&_th]:bg-stone-100 [&_th]:p-2 [&_th]:font-semibold [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-6 dark:[&_td]:border-zinc-700 dark:[&_th]:border-zinc-700 dark:[&_th]:bg-zinc-800"
                dangerouslySetInnerHTML={{ __html: docxHtml }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
