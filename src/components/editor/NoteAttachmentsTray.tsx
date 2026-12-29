import { useRef, useState, type DragEvent } from 'react';
import {
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Paperclip,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  attachmentDataToBlob,
  triggerBlobDownload,
} from '../../services/imagePipeline';
import type { Attachment } from '../../types/notebook';
import { formatFileSize } from '../../utils/formatters';

interface NoteAttachmentsTrayProps {
  attachments: Attachment[];
  readOnly?: boolean;
  onUploadFiles: (files: File[]) => Promise<void>;
  onPreviewFile: (attachment: Attachment) => void;
  onRemoveFile: (attachmentId: string) => Promise<void>;
}

export function NoteAttachmentsTray({
  attachments,
  readOnly = false,
  onUploadFiles,
  onPreviewFile,
  onRemoveFile,
}: NoteAttachmentsTrayProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDownload = (att: Attachment) => {
    const blob = attachmentDataToBlob(att.data, att.mimeType);
    triggerBlobDownload(blob, att.name);
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length > 0) {
      await onUploadFiles(files);
    }
  };

  return (
    <section
      aria-label="Tệp tài liệu đính kèm"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={`mt-10 rounded-2xl border p-4 transition sm:p-5 ${
        dragging
          ? 'border-accent-500 bg-accent-50/70 ring-2 ring-accent-500/20 dark:bg-accent-500/15'
          : 'border-stone-200/85 bg-stone-50/75 dark:border-zinc-800 dark:bg-zinc-900/50'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-100/80 text-accent-700 dark:bg-accent-500/20 dark:text-accent-300">
            <Paperclip className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-stone-900 dark:text-zinc-100">
              Tài liệu đính kèm ({attachments.length})
            </h3>
            <p className="text-[11px] text-stone-500 dark:text-zinc-400">
              Hỗ trợ xem trước trực tiếp tệp .pdf và .docx (kéo thả hoặc chọn tệp)
            </p>
          </div>
        </div>

        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="hidden"
          onChange={async (e) => {
            const list = Array.from(e.target.files || []);
            e.target.value = '';
            if (list.length > 0) {
              await onUploadFiles(list);
            }
          }}
        />

        {!readOnly && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="t-press flex min-h-[42px] items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-bold text-stone-800 shadow-sm hover:border-accent-400 hover:text-accent-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:border-accent-500"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Đính kèm PDF / DOCX</span>
          </button>
        )}
      </div>

      {attachments.length > 0 && (
        <ul className="mt-4 space-y-2">
          {attachments.map((att) => {
            const isPdf =
              att.mimeType === 'application/pdf' ||
              att.name.toLowerCase().endsWith('.pdf');

            return (
              <li
                key={att.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-white px-3.5 py-2.5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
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

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-stone-900 dark:text-zinc-100">
                      {att.name}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-zinc-400">
                      {isPdf ? 'Tài liệu PDF' : 'Tài liệu Word (.docx)'} •{' '}
                      {formatFileSize(att.size)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onPreviewFile(att)}
                    className="t-press flex min-h-[42px] items-center gap-1.5 rounded-xl bg-accent-600/12 px-3 py-1.5 text-xs font-bold text-accent-700 hover:bg-accent-600/20 dark:bg-accent-500/20 dark:text-accent-300"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Xem</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(att)}
                    title="Tải tệp về máy"
                    aria-label={`Tải về ${att.name}`}
                    className="t-press flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => onRemoveFile(att.id)}
                      title="Xóa tệp đính kèm"
                      aria-label={`Xóa ${att.name}`}
                      className="t-press flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-stone-200 bg-white text-rose-600 hover:border-rose-300 hover:bg-rose-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-rose-400 dark:hover:bg-rose-950/50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
