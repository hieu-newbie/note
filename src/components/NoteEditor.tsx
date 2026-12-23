import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Underline } from '@tiptap/extension-underline';
import { TextStyle } from '@tiptap/extension-text-style';
import { Color } from '@tiptap/extension-color';
import { Highlight } from '@tiptap/extension-highlight';
import { TextAlign } from '@tiptap/extension-text-align';
import { TaskList } from '@tiptap/extension-task-list';
import { TaskItem } from '@tiptap/extension-task-item';
import {
  Table,
  TableCell,
  TableHeader,
  TableRow,
} from '@tiptap/extension-table';
import { Placeholder } from '@tiptap/extension-placeholder';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  Bold,
  Check,
  CheckSquare,
  ChevronDown,
  Clock,
  Download,
  Eye,
  FileDown,
  FileText,
  Folder as FolderIcon,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Image as ImageIcon,
  ImagePlus,
  Italic,
  List as ListIcon,
  ListOrdered,
  Loader2,
  Minus,
  NotebookPen,
  Palette,
  Paperclip,
  Pin,
  Plus,
  Quote,
  Strikethrough,
  Table as TableIcon,
  Trash2,
  Underline as UnderlineIcon,
  UploadCloud,
  X,
} from 'lucide-react';
import { useAttachmentUrl } from '../hooks/useAttachmentUrl';
import {
  PAPER_STYLE_OPTIONS,
  type Attachment,
  type Folder,
  type Note,
  type PaperStyle,
} from '../types';
import { triggerBlobDownload } from '../utils/exportNote';
import {
  formatFileSize,
  formatFullDateTime,
  htmlToPlainText,
} from '../utils/format';
import { NotebookImageNode } from './editor/NotebookImageNode';

interface NoteEditorProps {
  note: Note | null;
  folders: Folder[];
  fileAttachments: Attachment[];
  onUpdateNote: (
    noteId: string,
    changes: Partial<
      Pick<
        Note,
        | 'title'
        | 'contentHtml'
        | 'contentText'
        | 'folderId'
        | 'isPinned'
        | 'paperStyle'
      >
    >
  ) => Promise<void>;
  onDeleteNote: (note: Note) => void;
  onUploadImages: (
    noteId: string,
    files: File[],
    options?: { asCover?: boolean }
  ) => Promise<Attachment[]>;
  onRemoveImage: (noteId: string, attachmentId: string) => Promise<void>;
  onRemoveCoverImage: (noteId: string) => Promise<void>;
  onUploadFiles: (noteId: string, files: File[]) => Promise<void>;
  onRemoveFile: (noteId: string, attachmentId: string) => Promise<void>;
  onPreviewFile: (attachment: Attachment) => void;
  onExportPdf: (note: Note) => Promise<void>;
  onExportDocx: (note: Note) => Promise<void>;
  onOpenLightbox: (attachmentId: string, caption?: string) => void;
  onCreateNote: () => void;
  onBackMobile: () => void;
}

const TEXT_COLORS = [
  { label: 'Mặc định', value: '' },
  { label: 'Xám đậm', value: '#374151' },
  { label: 'Đỏ san hô', value: '#dc2626' },
  { label: 'Cam đất', value: '#ea580c' },
  { label: 'Xanh ngọc', value: '#0d9488' },
  { label: 'Xanh dương', value: '#2563eb' },
  { label: 'Tím mộng', value: '#7c3aed' },
  { label: 'Hồng đậm', value: '#db2777' },
];

const HIGHLIGHT_COLORS = [
  { label: 'Bỏ tô sáng', value: '' },
  { label: 'Vàng nắng', value: '#fef08a' },
  { label: 'Xanh bạc hà', value: '#bbf7d0' },
  { label: 'Xanh trời', value: '#bae6fd' },
  { label: 'Hồng phấn', value: '#fbcfe8' },
  { label: 'Tím oải hương', value: '#ddd6fe' },
];

function ToolbarButton({
  active = false,
  disabled = false,
  title,
  onClick,
  children,
}: {
  active?: boolean;
  disabled?: boolean;
  title: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      title={title}
      aria-label={title}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-medium transition-colors disabled:opacity-40 ${
        active
          ? 'bg-accent-100 text-accent-700 dark:bg-accent-500/25 dark:text-accent-500'
          : 'text-stone-600 hover:bg-stone-200/70 hover:text-stone-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
      }`}
    >
      {children}
    </button>
  );
}

export function NoteEditor({
  note,
  folders,
  fileAttachments,
  onUpdateNote,
  onDeleteNote,
  onUploadImages,
  onRemoveImage,
  onRemoveCoverImage,
  onUploadFiles,
  onRemoveFile,
  onPreviewFile,
  onExportPdf,
  onExportDocx,
  onOpenLightbox,
  onCreateNote,
  onBackMobile,
}: NoteEditorProps) {
  const [title, setTitle] = useState('');
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [uploading, setUploading] = useState(false);
  const [exporting, setExporting] = useState<'pdf' | 'docx' | null>(null);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [openColorMenu, setOpenColorMenu] = useState<'text' | 'highlight' | null>(
    null
  );

  const imageInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const fileAttachmentInputRef = useRef<HTMLInputElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const saveTimerRef = useRef<number | null>(null);
  const activeNoteIdRef = useRef<string | null>(null);
  const titleRef = useRef('');
  const isHydratingRef = useRef(false);

  const onOpenLightboxRef = useRef(onOpenLightbox);
  onOpenLightboxRef.current = onOpenLightbox;

  const onRemoveImageRef = useRef(onRemoveImage);
  onRemoveImageRef.current = onRemoveImage;

  const coverUrl = useAttachmentUrl(note?.coverImageId);

  // Đóng menu Xuất file khi bấm ra ngoài
  useEffect(() => {
    if (!exportMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(e.target as Node)
      ) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [exportMenuOpen]);

  const flushSave = useCallback(
    async (targetId: string, nextTitle: string, nextHtml: string) => {
      await onUpdateNote(targetId, {
        title: nextTitle,
        contentHtml: nextHtml,
        contentText: htmlToPlainText(nextHtml),
      });
      if (activeNoteIdRef.current === targetId) {
        setSaveState('saved');
      }
    },
    [onUpdateNote]
  );

  // Auto-save sau 800ms kể từ lần ngừng gõ cuối cùng
  const scheduleSave = useCallback(
    (nextTitle: string, nextHtml: string) => {
      const targetId = activeNoteIdRef.current;
      if (!targetId) return;

      setSaveState('saving');
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }

      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        void flushSave(targetId, nextTitle, nextHtml);
      }, 800);
    },
    [flushSave]
  );

  const insertFilesRef = useRef<(files: File[]) => Promise<void>>(async () => {});

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        underline: false,
      }),
      Underline,
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
      TaskList,
      TaskItem.configure({
        nested: true,
      }),
      Table.configure({
        resizable: false,
      }),
      TableRow,
      TableHeader,
      TableCell,
      Placeholder.configure({
        placeholder:
          'Bắt đầu viết ghi chú, tạo checklist, kẻ bảng hoặc kéo thả / dán ảnh (Ctrl+V) vào trang này...',
      }),
      NotebookImageNode.configure({
        onOpenLightbox: (attachmentId, caption) => {
          onOpenLightboxRef.current(attachmentId, caption);
        },
        onRemoveAttachment: (attachmentId) => {
          const currentId = activeNoteIdRef.current;
          if (currentId) {
            void onRemoveImageRef.current(currentId, attachmentId);
          }
        },
      }),
    ],
    content: note?.contentHtml ?? '',
    editorProps: {
      handlePaste: (_view, event) => {
        const items = event.clipboardData?.items;
        if (!items) return false;
        const imageFiles: File[] = [];
        for (const item of Array.from(items)) {
          if (item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (file) imageFiles.push(file);
          }
        }
        if (imageFiles.length > 0) {
          event.preventDefault();
          void insertFilesRef.current(imageFiles);
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      if (isHydratingRef.current) return;
      scheduleSave(titleRef.current, currentEditor.getHTML());
    },
  });

  insertFilesRef.current = async (files: File[]) => {
    const targetNoteId = activeNoteIdRef.current;
    if (!targetNoteId || !editor || files.length === 0) return;

    const validImages = files.filter((f) => f.type.startsWith('image/'));
    if (validImages.length === 0) return;

    try {
      setUploading(true);
      const saved = await onUploadImages(targetNoteId, validImages);
      if (saved.length > 0 && activeNoteIdRef.current === targetNoteId) {
        const chain = editor.chain().focus();
        for (const att of saved) {
          chain.insertNotebookImage({
            attachmentId: att.id,
            size: 'md',
            caption: '',
          });
        }
        chain.run();
        void flushSave(targetNoteId, titleRef.current, editor.getHTML());
      }
    } finally {
      setUploading(false);
    }
  };

  useEffect(() => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    activeNoteIdRef.current = note?.id ?? null;
    const nextTitle = note?.title ?? '';
    setTitle(nextTitle);
    titleRef.current = nextTitle;
    setSaveState('saved');
    setOpenColorMenu(null);
    setExportMenuOpen(false);

    if (editor) {
      isHydratingRef.current = true;
      editor.commands.setContent(note?.contentHtml ?? '', {
        emitUpdate: false,
      });
      isHydratingRef.current = false;
    }
  }, [note?.id, editor]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const handleTitleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const nextTitle = e.target.value;
    setTitle(nextTitle);
    titleRef.current = nextTitle;
    scheduleSave(nextTitle, editor?.getHTML() ?? '');
  };

  const handleInlineImagesSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const files = Array.from(e.target.files);
    e.target.value = '';
    await insertFilesRef.current(files);
  };

  const handleCoverSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    if (!note || !e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    e.target.value = '';
    try {
      setUploading(true);
      await onUploadImages(note.id, [file], { asCover: true });
    } finally {
      setUploading(false);
    }
  };

  const handleFileAttachmentsSelect = async (
    e: ChangeEvent<HTMLInputElement>
  ) => {
    if (!note || !e.target.files || e.target.files.length === 0) return;
    const files = Array.from(e.target.files);
    e.target.value = '';
    try {
      setUploading(true);
      await onUploadFiles(note.id, files);
    } finally {
      setUploading(false);
    }
  };

  const handleExport = async (format: 'pdf' | 'docx') => {
    if (!note) return;
    setExportMenuOpen(false);
    try {
      setExporting(format);
      // Đảm bảo xuất đúng dữ liệu mới nhất đang hiển thị trên trình soạn thảo
      const latestHtml = editor?.getHTML() ?? note.contentHtml;
      const snapshotNote: Note = {
        ...note,
        title: titleRef.current,
        contentHtml: latestHtml,
        contentText: htmlToPlainText(latestHtml),
      };
      if (format === 'pdf') {
        await onExportPdf(snapshotNote);
      } else {
        await onExportDocx(snapshotNote);
      }
    } finally {
      setExporting(null);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (Array.from(e.dataTransfer.types).includes('Files')) {
      e.preventDefault();
      if (!isDraggingOver) setIsDraggingOver(true);
    }
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (e.currentTarget === e.target) {
      setIsDraggingOver(false);
    }
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const dropped = Array.from(e.dataTransfer.files || []);
    const images = dropped.filter((f) => f.type.startsWith('image/'));
    const docs = dropped.filter((f) => {
      const lower = f.name.toLowerCase();
      return lower.endsWith('.pdf') || lower.endsWith('.docx');
    });

    if (images.length > 0) {
      await insertFilesRef.current(images);
    }
    if (docs.length > 0 && note) {
      setUploading(true);
      try {
        await onUploadFiles(note.id, docs);
      } finally {
        setUploading(false);
      }
    }
  };

  if (!note) {
    return (
      <main className="flex h-full flex-1 flex-col items-center justify-center bg-white p-8 text-center dark:bg-zinc-950">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-accent-50 text-accent-600 shadow-sm dark:bg-accent-500/15 dark:text-accent-500">
          <NotebookPen className="h-8 w-8" />
        </div>
        <h2 className="mt-5 text-lg font-bold text-stone-900 dark:text-zinc-100">
          Chọn một ghi chú để bắt đầu
        </h2>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-stone-500 dark:text-zinc-400">
          Chọn ghi chú từ danh sách bên cạnh hoặc tạo một trang sổ tay mới. Mọi
          thay đổi, hình ảnh và tài liệu đính kèm đều được lưu tự động trên
          thiết bị của bạn.
        </p>
        <button
          type="button"
          onClick={onCreateNote}
          className="mt-6 flex min-h-[44px] items-center gap-2 rounded-xl bg-accent-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-accent-700 active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          <span>Tạo ghi chú mới</span>
        </button>
      </main>
    );
  }

  const paperStyle: PaperStyle = note.paperStyle ?? 'plain';
  const paperClass =
    paperStyle === 'lined'
      ? 'paper-lined'
      : paperStyle === 'dot'
        ? 'paper-dot'
        : 'paper-plain';

  const isInTable = editor?.isActive('table') ?? false;

  return (
    <main
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="relative flex h-full flex-1 flex-col bg-white dark:bg-zinc-950"
    >
      {/* Lớp phủ trực quan khi kéo thả ảnh hoặc tài liệu vào trang */}
      {isDraggingOver && (
        <div className="pointer-events-none absolute inset-3 z-40 flex animate-fade-in flex-col items-center justify-center rounded-3xl border-2 border-dashed border-accent-500 bg-accent-50/90 backdrop-blur-sm dark:bg-zinc-900/90">
          <UploadCloud className="h-12 w-12 text-accent-600 dark:text-accent-500" />
          <p className="mt-3 text-base font-bold text-accent-700 dark:text-zinc-100">
            Thả ảnh hoặc tệp PDF / DOCX vào đây
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-zinc-400">
            Ảnh sẽ được nén nhẹ chèn vào trang; tài liệu sẽ được gắn vào Tệp đính kèm
          </p>
        </div>
      )}

      {/* Thanh tiêu đề trên cùng */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200/80 bg-white px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-950 sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onBackMobile}
            aria-label="Quay lại danh sách ghi chú"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-stone-200 text-stone-700 transition-colors hover:bg-stone-100 dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-900 md:hidden"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          {/* Bộ chọn thư mục */}
          <div className="relative flex items-center">
            <FolderIcon className="pointer-events-none absolute left-3 h-4 w-4 text-stone-400 dark:text-zinc-500" />
            <select
              aria-label="Chọn thư mục cho ghi chú"
              value={note.folderId ?? ''}
              onChange={(e) =>
                onUpdateNote(note.id, {
                  folderId: e.target.value || null,
                })
              }
              className="min-h-[38px] max-w-[160px] cursor-pointer truncate rounded-xl border border-stone-200 bg-stone-50 py-1.5 pl-9 pr-6 text-xs font-medium text-stone-700 transition-colors hover:border-stone-300 focus:border-accent-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
            >
              <option value="">Chưa phân loại</option>
              {folders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.icon} {folder.name}
                </option>
              ))}
            </select>
          </div>

          {/* Bộ chọn nền giấy sổ tay */}
          <div
            className="hidden items-center rounded-xl border border-stone-200 bg-stone-50 p-0.5 dark:border-zinc-800 dark:bg-zinc-900 xl:flex"
            role="group"
            aria-label="Kiểu nền giấy sổ tay"
          >
            {PAPER_STYLE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  onUpdateNote(note.id, { paperStyle: opt.id })
                }
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-all ${
                  paperStyle === opt.id
                    ? 'bg-white text-accent-600 shadow-sm dark:bg-zinc-800 dark:text-accent-500'
                    : 'text-stone-500 hover:text-stone-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Trạng thái lưu & nút Xuất file / Ảnh bìa / Ghim / Xóa */}
        <div className="flex items-center gap-1.5">
          <span className="mr-1 inline-flex items-center gap-1.5 text-xs text-stone-400 dark:text-zinc-500">
            {saveState === 'saving' || uploading || exporting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-500" />
                <span className="hidden sm:inline">
                  {exporting
                    ? `Đang xuất ${exporting.toUpperCase()}...`
                    : uploading
                      ? 'Đang xử lý tệp...'
                      : 'Đang lưu...'}
                </span>
              </>
            ) : (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-500" />
                <span className="hidden sm:inline">Đã lưu</span>
              </>
            )}
          </span>

          {/* Menu Xuất file (PDF / DOCX) */}
          <div ref={exportMenuRef} className="relative">
            <button
              type="button"
              disabled={exporting !== null}
              onClick={() => setExportMenuOpen((prev) => !prev)}
              title="Xuất ghi chú ra PDF hoặc Word"
              className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-2.5 text-xs font-semibold text-stone-700 transition-colors hover:border-accent-500 hover:text-accent-600 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-accent-500 dark:hover:text-accent-500"
            >
              <FileDown className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Xuất file</span>
              <ChevronDown className="h-3 w-3 opacity-70" />
            </button>

            {exportMenuOpen && (
              <div className="absolute right-0 top-full z-30 mt-1.5 w-48 animate-slide-up rounded-2xl border border-stone-200 bg-white p-1.5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
                <button
                  type="button"
                  onClick={() => void handleExport('pdf')}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-[10px] font-bold text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                    PDF
                  </span>
                  <div>
                    <p className="font-semibold">Xuất PDF</p>
                    <p className="text-[10px] text-stone-400">
                      Giữ chuẩn tiếng Việt & ảnh
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => void handleExport('docx')}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50 text-[10px] font-bold text-sky-600 dark:bg-sky-950/60 dark:text-sky-400">
                    DOC
                  </span>
                  <div>
                    <p className="font-semibold">Xuất Word (.docx)</p>
                    <p className="text-[10px] text-stone-400">
                      Mở trên Word / Google Docs
                    </p>
                  </div>
                </button>
              </div>
            )}
          </div>

          <input
            ref={coverInputRef}
            type="file"
            accept="image/*"
            onChange={handleCoverSelect}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => coverInputRef.current?.click()}
            title="Chọn ảnh bìa cho trang ghi chú"
            className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-2.5 text-xs font-medium text-stone-600 transition-colors hover:bg-stone-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            <span className="hidden 2xl:inline">
              {coverUrl ? 'Đổi bìa' : 'Ảnh bìa'}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdateNote(note.id, { isPinned: !note.isPinned })
            }
            title={note.isPinned ? 'Bỏ ghim ghi chú' : 'Ghim vào Yêu thích'}
            className={`flex min-h-[38px] min-w-[38px] items-center justify-center gap-1 rounded-xl border px-2.5 text-xs font-medium transition-all ${
              note.isPinned
                ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-400'
                : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            <Pin
              className={`h-3.5 w-3.5 ${note.isPinned ? 'fill-current' : ''}`}
            />
          </button>

          <button
            type="button"
            onClick={() => onDeleteNote(note)}
            title="Xóa ghi chú"
            className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:border-rose-900 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Vùng cuộn chính chứa thanh công cụ cố định (sticky) và trang sổ tay */}
      <div className={`flex-1 overflow-y-auto ${paperClass}`}>
        {editor && (
          <div className="sticky top-0 z-20 border-b border-stone-200/80 bg-white/95 px-3 py-2 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-950/95 sm:px-6">
            <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-0.5">
              {/* Tiêu đề H1, H2, H3 */}
              <ToolbarButton
                title="Tiêu đề lớn (H1)"
                active={editor.isActive('heading', { level: 1 })}
                onClick={() =>
                  editor.chain().focus().toggleHeading({ level: 1 }).run()
                }
              >
                <Heading1 className="h-4 w-4" />
              </ToolbarButton>
              <ToolbarButton
                title="Tiêu đề vừa (H2)"
                active={editor.isActive('heading', { level: 2 })}
                onClick={() =>
                  editor.chain().focus().toggleHeading({ level: 2 }).run()
                }
              >
                <Heading2 className="h-4 w-4" />
              </ToolbarButton>
              <ToolbarButton
                title="Tiêu đề nhỏ (H3)"
                active={editor.isActive('heading', { level: 3 })}
                onClick={() =>
                  editor.chain().focus().toggleHeading({ level: 3 }).run()
                }
              >
                <Heading3 className="h-4 w-4" />
              </ToolbarButton>

              <div className="mx-1 h-4 w-px bg-stone-200 dark:bg-zinc-800" />

              {/* Định dạng chữ */}
              <ToolbarButton
                title="In đậm (Ctrl+B)"
                active={editor.isActive('bold')}
                onClick={() => editor.chain().focus().toggleBold().run()}
              >
                <Bold className="h-4 w-4" />
              </ToolbarButton>
              <ToolbarButton
                title="In nghiêng (Ctrl+I)"
                active={editor.isActive('italic')}
                onClick={() => editor.chain().focus().toggleItalic().run()}
              >
                <Italic className="h-4 w-4" />
              </ToolbarButton>
              <ToolbarButton
                title="Gạch chân (Ctrl+U)"
                active={editor.isActive('underline')}
                onClick={() => editor.chain().focus().toggleUnderline().run()}
              >
                <UnderlineIcon className="h-4 w-4" />
              </ToolbarButton>
              <ToolbarButton
                title="Gạch ngang chữ"
                active={editor.isActive('strike')}
                onClick={() => editor.chain().focus().toggleStrike().run()}
              >
                <Strikethrough className="h-4 w-4" />
              </ToolbarButton>

              {/* Màu chữ */}
              <div className="relative">
                <ToolbarButton
                  title="Màu chữ"
                  active={openColorMenu === 'text'}
                  onClick={() =>
                    setOpenColorMenu((prev) =>
                      prev === 'text' ? null : 'text'
                    )
                  }
                >
                  <Palette className="h-4 w-4" />
                </ToolbarButton>
                {openColorMenu === 'text' && (
                  <div className="absolute left-0 top-full z-30 mt-1.5 flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white p-2 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
                    {TEXT_COLORS.map((c) => (
                      <button
                        key={c.label}
                        type="button"
                        title={c.label}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          if (!c.value) {
                            editor.chain().focus().unsetColor().run();
                          } else {
                            editor.chain().focus().setColor(c.value).run();
                          }
                          setOpenColorMenu(null);
                        }}
                        className="flex h-6 w-6 items-center justify-center rounded-full border border-stone-300 transition-transform hover:scale-110 dark:border-zinc-600"
                        style={{
                          backgroundColor: c.value || 'transparent',
                        }}
                      >
                        {!c.value && (
                          <X className="h-3 w-3 text-stone-500" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Tô sáng */}
              <div className="relative">
                <ToolbarButton
                  title="Tô sáng (Highlight)"
                  active={
                    openColorMenu === 'highlight' ||
                    editor.isActive('highlight')
                  }
                  onClick={() =>
                    setOpenColorMenu((prev) =>
                      prev === 'highlight' ? null : 'highlight'
                    )
                  }
                >
                  <Highlighter className="h-4 w-4" />
                </ToolbarButton>
                {openColorMenu === 'highlight' && (
                  <div className="absolute left-0 top-full z-30 mt-1.5 flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white p-2 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
                    {HIGHLIGHT_COLORS.map((c) => (
                      <button
                        key={c.label}
                        type="button"
                        title={c.label}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          if (!c.value) {
                            editor.chain().focus().unsetHighlight().run();
                          } else {
                            editor
                              .chain()
                              .focus()
                              .toggleHighlight({ color: c.value })
                              .run();
                          }
                          setOpenColorMenu(null);
                        }}
                        className="flex h-6 w-6 items-center justify-center rounded-full border border-stone-300 transition-transform hover:scale-110 dark:border-zinc-600"
                        style={{
                          backgroundColor: c.value || 'transparent',
                        }}
                      >
                        {!c.value && (
                          <X className="h-3 w-3 text-stone-500" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="mx-1 h-4 w-px bg-stone-200 dark:bg-zinc-800" />

              {/* Căn lề */}
              <ToolbarButton
                title="Căn trái"
                active={editor.isActive({ textAlign: 'left' })}
                onClick={() =>
                  editor.chain().focus().setTextAlign('left').run()
                }
              >
                <AlignLeft className="h-4 w-4" />
              </ToolbarButton>
              <ToolbarButton
                title="Căn giữa"
                active={editor.isActive({ textAlign: 'center' })}
                onClick={() =>
                  editor.chain().focus().setTextAlign('center').run()
                }
              >
                <AlignCenter className="h-4 w-4" />
              </ToolbarButton>
              <ToolbarButton
                title="Căn phải"
                active={editor.isActive({ textAlign: 'right' })}
                onClick={() =>
                  editor.chain().focus().setTextAlign('right').run()
                }
              >
                <AlignRight className="h-4 w-4" />
              </ToolbarButton>

              <div className="mx-1 h-4 w-px bg-stone-200 dark:bg-zinc-800" />

              {/* Danh sách & Checklist */}
              <ToolbarButton
                title="Danh sách chấm tròn"
                active={editor.isActive('bulletList')}
                onClick={() =>
                  editor.chain().focus().toggleBulletList().run()
                }
              >
                <ListIcon className="h-4 w-4" />
              </ToolbarButton>
              <ToolbarButton
                title="Danh sách đánh số"
                active={editor.isActive('orderedList')}
                onClick={() =>
                  editor.chain().focus().toggleOrderedList().run()
                }
              >
                <ListOrdered className="h-4 w-4" />
              </ToolbarButton>
              <ToolbarButton
                title="Danh sách việc cần làm (Checklist)"
                active={editor.isActive('taskList')}
                onClick={() => editor.chain().focus().toggleTaskList().run()}
              >
                <CheckSquare className="h-4 w-4" />
              </ToolbarButton>

              <div className="mx-1 h-4 w-px bg-stone-200 dark:bg-zinc-800" />

              {/* Trích dẫn, Bảng, Đường kẻ ngang */}
              <ToolbarButton
                title="Trích dẫn (Quote)"
                active={editor.isActive('blockquote')}
                onClick={() =>
                  editor.chain().focus().toggleBlockquote().run()
                }
              >
                <Quote className="h-4 w-4" />
              </ToolbarButton>
              <ToolbarButton
                title="Chèn bảng 3x3"
                active={isInTable}
                onClick={() =>
                  editor
                    .chain()
                    .focus()
                    .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
                    .run()
                }
              >
                <TableIcon className="h-4 w-4" />
              </ToolbarButton>
              <ToolbarButton
                title="Đường kẻ ngang"
                onClick={() =>
                  editor.chain().focus().setHorizontalRule().run()
                }
              >
                <Minus className="h-4 w-4" />
              </ToolbarButton>

              <div className="mx-1 h-4 w-px bg-stone-200 dark:bg-zinc-800" />

              {/* Chèn ảnh & Đính kèm PDF/DOCX */}
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleInlineImagesSelect}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploading}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => imageInputRef.current?.click()}
                className="flex h-8 items-center gap-1.5 rounded-lg bg-accent-50 px-2.5 text-xs font-semibold text-accent-700 transition-colors hover:bg-accent-100 disabled:opacity-50 dark:bg-accent-500/15 dark:text-accent-500 dark:hover:bg-accent-500/25"
              >
                <ImagePlus className="h-4 w-4" />
                <span>Chèn ảnh</span>
              </button>

              <input
                ref={fileAttachmentInputRef}
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                multiple
                onChange={handleFileAttachmentsSelect}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploading}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => fileAttachmentInputRef.current?.click()}
                title="Đính kèm tài liệu .pdf hoặc .docx"
                className="ml-1 flex h-8 items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <Paperclip className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Đính kèm</span>
              </button>
            </div>

            {isInTable && (
              <div className="mx-auto mt-2 flex max-w-4xl flex-wrap items-center gap-1.5 border-t border-stone-100 pt-2 text-[11px] dark:border-zinc-800">
                <span className="font-semibold text-stone-400 dark:text-zinc-500">
                  Bảng:
                </span>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => editor.chain().focus().addRowAfter().run()}
                  className="rounded-md bg-stone-100 px-2 py-1 font-medium text-stone-700 hover:bg-stone-200 dark:bg-zinc-800 dark:text-zinc-300"
                >
                  + Hàng
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => editor.chain().focus().addColumnAfter().run()}
                  className="rounded-md bg-stone-100 px-2 py-1 font-medium text-stone-700 hover:bg-stone-200 dark:bg-zinc-800 dark:text-zinc-300"
                >
                  + Cột
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => editor.chain().focus().deleteRow().run()}
                  className="rounded-md bg-stone-100 px-2 py-1 font-medium text-stone-700 hover:bg-rose-100 hover:text-rose-600 dark:bg-zinc-800 dark:text-zinc-300"
                >
                  - Hàng
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => editor.chain().focus().deleteColumn().run()}
                  className="rounded-md bg-stone-100 px-2 py-1 font-medium text-stone-700 hover:bg-rose-100 hover:text-rose-600 dark:bg-zinc-800 dark:text-zinc-300"
                >
                  - Cột
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => editor.chain().focus().deleteTable().run()}
                  className="rounded-md bg-rose-50 px-2 py-1 font-medium text-rose-600 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-400"
                >
                  Xóa bảng
                </button>
              </div>
            )}
          </div>
        )}

        {/* Ảnh bìa trang ghi chú */}
        {coverUrl && note.coverImageId && (
          <div className="group relative h-44 w-full overflow-hidden border-b border-stone-200/70 bg-stone-100 dark:border-zinc-800 dark:bg-zinc-900 sm:h-56">
            <img
              src={coverUrl}
              alt="Ảnh bìa ghi chú"
              onClick={() =>
                onOpenLightbox(note.coverImageId!, 'Ảnh bìa ghi chú')
              }
              className="h-full w-full cursor-zoom-in object-cover"
            />
            <div className="absolute bottom-3 right-3 flex items-center gap-1.5 opacity-95 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
              <button
                type="button"
                onClick={() => coverInputRef.current?.click()}
                className="rounded-xl bg-black/65 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md hover:bg-black/80"
              >
                Đổi ảnh bìa
              </button>
              <button
                type="button"
                onClick={() => onRemoveCoverImage(note.id)}
                className="rounded-xl bg-black/65 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md hover:bg-rose-600"
              >
                Gỡ bìa
              </button>
            </div>
          </div>
        )}

        {/* Trang nội dung sổ tay */}
        <div className="mx-auto max-w-3xl px-5 py-6 sm:px-10 sm:py-8">
          {/* Nút chọn nền giấy trên màn hình nhỏ / vừa */}
          <div className="mb-4 flex items-center gap-1.5 xl:hidden">
            {PAPER_STYLE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  onUpdateNote(note.id, { paperStyle: opt.id })
                }
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                  paperStyle === opt.id
                    ? 'border-accent-500 bg-accent-50 text-accent-700 dark:bg-accent-500/20 dark:text-accent-500'
                    : 'border-stone-200 bg-white text-stone-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
                }`}
              >
                Giấy {opt.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={title}
            onChange={handleTitleChange}
            placeholder="Tiêu đề ghi chú..."
            className="w-full bg-transparent text-2xl font-bold tracking-tight text-stone-900 placeholder:text-stone-300 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-700 sm:text-3xl"
          />

          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-400 dark:text-zinc-500">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              Cập nhật: {formatFullDateTime(note.updatedAt)}
            </span>
            <span>Tạo lúc: {formatFullDateTime(note.createdAt)}</span>
          </div>

          {/* Vùng soạn thảo Rich-Text Tiptap */}
          <div className="notebook-tiptap mt-6 text-stone-800 dark:text-zinc-200">
            <EditorContent editor={editor} />
          </div>

          {/* Khu vực Tệp đính kèm (.pdf, .docx) */}
          <section className="mt-10 rounded-2xl border border-stone-200/90 bg-white/90 p-4 shadow-sm backdrop-blur-xs dark:border-zinc-800 dark:bg-zinc-900/85">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Paperclip className="h-4 w-4 text-accent-600 dark:text-accent-500" />
                <h3 className="text-sm font-bold text-stone-900 dark:text-zinc-100">
                  Tệp đính kèm ({fileAttachments.length})
                </h3>
              </div>
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileAttachmentInputRef.current?.click()}
                className="flex min-h-[36px] items-center gap-1.5 rounded-xl bg-stone-100 px-3 text-xs font-semibold text-stone-700 transition-colors hover:bg-accent-50 hover:text-accent-700 disabled:opacity-50 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-accent-500/15 dark:hover:text-accent-500"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tải lên .pdf / .docx</span>
              </button>
            </div>

            {fileAttachments.length === 0 ? (
              <p className="mt-2.5 text-xs text-stone-500 dark:text-zinc-400">
                Chưa có tài liệu đính kèm. Bạn có thể tải lên tệp{' '}
                <strong>.pdf</strong> hoặc <strong>.docx</strong> để lưu cục bộ
                và đọc trực tiếp ngay trong ứng dụng.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {fileAttachments.map((file) => {
                  const isPdf =
                    file.name.toLowerCase().endsWith('.pdf') ||
                    file.mimeType === 'application/pdf';

                  return (
                    <div
                      key={file.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200/80 bg-stone-50/70 px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/60"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold ${
                            isPdf
                              ? 'bg-rose-100 text-rose-600 dark:bg-rose-950/70 dark:text-rose-400'
                              : 'bg-sky-100 text-sky-600 dark:bg-sky-950/70 dark:text-sky-400'
                          }`}
                        >
                          {isPdf ? 'PDF' : 'DOCX'}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-stone-800 dark:text-zinc-100">
                            {file.name}
                          </p>
                          <p className="text-[11px] text-stone-400 dark:text-zinc-500">
                            {formatFileSize(file.size)}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onPreviewFile(file)}
                          className="flex h-8 items-center gap-1 rounded-lg bg-accent-50 px-2.5 text-xs font-semibold text-accent-700 transition-colors hover:bg-accent-100 dark:bg-accent-500/15 dark:text-accent-500 dark:hover:bg-accent-500/25"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Xem</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const blob =
                              file.data instanceof Blob
                                ? file.data
                                : new Blob([file.data], {
                                    type: file.mimeType,
                                  });
                            triggerBlobDownload(blob, file.name);
                          }}
                          title="Tải về máy"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-200/70 hover:text-stone-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveFile(note.id, file.id)}
                          title="Xóa tệp đính kèm"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-rose-100 hover:text-rose-600 dark:text-zinc-400 dark:hover:bg-rose-950/70 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-stone-400 dark:text-zinc-500">
              <FileText className="h-3.5 w-3.5" />
              <span>
                Tài liệu được lưu trực tiếp trong IndexedDB của trình duyệt,
                không gửi ra máy chủ bên ngoài.
              </span>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
