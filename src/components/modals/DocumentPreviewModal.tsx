import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  X,
} from 'lucide-react';
import {
  convertDocxToSafeHtml,
  validatePdfBlob,
} from '../../services/filePreviewService';
import {
  attachmentDataToBlob,
  triggerBlobDownload,
} from '../../services/imagePipeline';
import type { Attachment } from '../../types/notebook';
import { formatFileSize } from '../../utils/formatters';
import { BACKDROP_VARIANTS, MODAL_VARIANTS } from '../../utils/motionPresets';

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

  useEffect(() => {
    if (!attachment) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [attachment, onClose]);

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
    setLoading(true);
    setError(null);
    setPdfUrl(null);
    setDocxHtml(null);

    const blob = attachmentDataToBlob(attachment.data, attachment.mimeType);
    const isPdf =
      attachment.mimeType === 'application/pdf' ||
      attachment.name.toLowerCase().endsWith('.pdf');

    const loadPreview = async () => {
      try {
        if (isPdf) {
          const check = await validatePdfBlob(blob);
          if (cancelled) return;
          if (!check.valid) {
            setError(check.reason || 'Tệp PDF bị lỗi hoặc sai định dạng.');
            return;
          }
          createdObjectUrl = URL.createObjectURL(blob);
          setPdfUrl(createdObjectUrl);
        } else {
          const safeHtml = await convertDocxToSafeHtml(blob);
          if (cancelled) return;
          setDocxHtml(
            safeHtml.trim()
              ? safeHtml
              : '<p><em>Tài liệu Word này không có nội dung văn bản hiển thị.</em></p>'
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Không thể xem trước tài liệu này do tệp bị hỏng.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadPreview();

    return () => {
      cancelled = true;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [attachment]);

  const isPdf = attachment
    ? attachment.mimeType === 'application/pdf' ||
      attachment.name.toLowerCase().endsWith('.pdf')
    : false;

  const handleDownload = () => {
    if (!attachment) return;
    const blob = attachmentDataToBlob(attachment.data, attachment.mimeType);
    triggerBlobDownload(blob, attachment.name);
  };

  return (
    <AnimatePresence>
      {attachment && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`Xem trước tài liệu ${attachment.name}`}
          variants={BACKDROP_VARIANTS}
          initial="initial"
          animate="animate"
          exit="exit"
          className="glass-backdrop fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-6"
          onClick={onClose}
        >
          <motion.div
            variants={MODAL_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            className="glass-modal flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl text-stone-900 dark:text-zinc-100"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-stone-200/80 px-5 py-3.5 dark:border-zinc-800">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    isPdf
                      ? 'bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
                      : 'bg-sky-100 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400'
                  }`}
                >
                  {isPdf ? (
                    <FileText className="h-5 w-5" />
                  ) : (
                    <FileSpreadsheet className="h-5 w-5" />
                  )}
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-bold sm:text-base">
                    {attachment.name}
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-zinc-400">
                    {isPdf ? 'Xem trước PDF' : 'Xem trước Word (.docx)'} •{' '}
                    {formatFileSize(attachment.size)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="t-press flex min-h-[40px] items-center gap-1.5 rounded-xl bg-accent-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-accent-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Tải về</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Đóng xem trước"
                  className="t-press flex h-10 w-10 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-200/70 dark:text-zinc-400 dark:hover:bg-zinc-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-auto bg-stone-100/80 p-4 dark:bg-zinc-950/70 sm:p-6">
              {loading && (
                <div className="flex h-full flex-col items-center justify-center gap-3 text-stone-500 dark:text-zinc-400">
                  <Loader2 className="h-8 w-8 animate-spin text-accent-600" />
                  <p className="text-sm font-medium">
                    Đang kiểm tra và hiển thị tài liệu...
                  </p>
                </div>
              )}

              {!loading && error && (
                <div className="mx-auto mt-10 max-w-lg rounded-3xl border border-rose-200 bg-white p-6 text-center shadow-sm dark:border-rose-900/60 dark:bg-zinc-900">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                    <AlertCircle className="h-7 w-7" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-stone-900 dark:text-zinc-100">
                    Không thể hiển thị tài liệu này
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-zinc-400">
                    {error}
                  </p>
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="t-press mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-2xl border border-stone-200 bg-stone-50 px-4 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                  >
                    <Download className="h-4 w-4" />
                    <span>Tải tệp gốc về máy để kiểm tra</span>
                  </button>
                </div>
              )}

              {!loading && !error && pdfUrl && (
                <iframe
                  title={attachment.name}
                  src={pdfUrl}
                  className="h-full min-h-[540px] w-full rounded-2xl border border-stone-200 bg-white dark:border-zinc-800"
                />
              )}

              {!loading && !error && docxHtml !== null && (
                <div
                  className="docx-reader mx-auto max-w-3xl rounded-2xl border border-stone-200 bg-white p-6 text-sm text-stone-800 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 sm:p-10"
                  dangerouslySetInnerHTML={{ __html: docxHtml }}
                />
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
