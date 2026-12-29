import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Underline } from '@tiptap/extension-underline';
import { TextStyle } from '@tiptap/extension-text-style';
import { Color } from '@tiptap/extension-color';
import { Highlight } from '@tiptap/extension-highlight';
import { TextAlign } from '@tiptap/extension-text-align';
import { TaskList } from '@tiptap/extension-task-list';
import { TaskItem } from '@tiptap/extension-task-item';
import { Table } from '@tiptap/extension-table';
import { TableRow } from '@tiptap/extension-table-row';
import { TableCell } from '@tiptap/extension-table-cell';
import { TableHeader } from '@tiptap/extension-table-header';
import { Placeholder } from '@tiptap/extension-placeholder';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  Download,
  FileDown,
  FileText,
  Folder as FolderIcon,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  NotebookPen,
  Pin,
  Plus,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useObjectUrl } from '../../hooks/useObjectUrl';
import {
  PAPER_STYLE_OPTIONS,
  type Attachment,
  type Folder,
  type Note,
  type PaperStyle,
} from '../../types/notebook';
import { countWords, formatFullDateTime } from '../../utils/formatters';
import { NotebookImageNode } from './NotebookImageNode';
import { NoteAttachmentsTray } from './NoteAttachmentsTray';
import { RichToolbar } from './RichToolbar';

interface NoteStudioEditorProps {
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

const AUTOSAVE_DELAY_MS = 800;

export function NoteStudioEditor({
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
}: NoteStudioEditorProps) {
  const [title, setTitle] = useState(note?.title ?? '');
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [dragActive, setDragActive] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [paperMenuOpen, setPaperMenuOpen] = useState(false);
  const [exportingType, setExportingType] = useState<'pdf' | 'docx' | null>(
    null
  );

  const imageInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const paperMenuRef = useRef<HTMLDivElement>(null);
  const dragDepthRef = useRef(0);

  const saveTimerRef = useRef<number | null>(null);
  const pendingPayloadRef = useRef<{
    noteId: string;
    title: string;
    contentHtml: string;
    contentText: string;
  } | null>(null);

  const activeNoteIdRef = useRef<string | null>(note?.id ?? null);
  activeNoteIdRef.current = note?.id ?? null;

  const titleRef = useRef(title);
  titleRef.current = title;

  const onOpenLightboxRef = useRef(onOpenLightbox);
  onOpenLightboxRef.current = onOpenLightbox;

  const onRemoveImageRef = useRef(onRemoveImage);
  onRemoveImageRef.current = onRemoveImage;

  const onUploadImagesRef = useRef(onUploadImages);
  onUploadImagesRef.current = onUploadImages;

  const { url: coverUrl } = useObjectUrl(note?.coverImageId);

  const flushPendingSave = useCallback(async () => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingPayloadRef.current;
    if (!pending) return;
    pendingPayloadRef.current = null;

    await onUpdateNote(pending.noteId, {
      title: pending.title,
      contentHtml: pending.contentHtml,
      contentText: pending.contentText,
    });
    setSaveState('saved');
  }, [onUpdateNote]);

  const scheduleAutoSave = useCallback(
    (payload: {
      noteId: string;
      title: string;
      contentHtml: string;
      contentText: string;
    }) => {
      pendingPayloadRef.current = payload;
      setSaveState('saving');

      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        void flushPendingSave();
      }, AUTOSAVE_DELAY_MS);
    },
    [flushPendingSave]
  );

  // Đóng dropdown khi bấm ra ngoài
  useEffect(() => {
    if (!exportMenuOpen && !paperMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (exportMenuRef.current && !exportMenuRef.current.contains(target)) {
        setExportMenuOpen(false);
      }
      if (paperMenuRef.current && !paperMenuRef.current.contains(target)) {
        setPaperMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [exportMenuOpen, paperMenuOpen]);

  // Lưu ngay lập tức nếu component unmount khi đang chờ debounce
  useEffect(() => {
    return () => {
      void flushPendingSave();
    };
  }, [flushPendingSave]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        underline: false,
      }),
      Underline,
      TextStyle,
      Color,
      Highlight.configure({
        multicolor: true,
      }),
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
          'Bắt đầu viết ghi chú... Bạn có thể kéo thả ảnh, dán trực tiếp bằng Ctrl+V hoặc dùng thanh công cụ bên trên.',
      }),
      NotebookImageNode.configure({
        onOpenLightbox: (attachmentId, caption) => {
          onOpenLightboxRef.current(attachmentId, caption);
        },
        onRemoveImage: (attachmentId) => {
          const currentId = activeNoteIdRef.current;
          if (currentId) {
            void onRemoveImageRef.current(currentId, attachmentId);
          }
        },
      }),
    ],
    content: note?.contentHtml ?? '',
    editorProps: {
      attributes: {
        class: 'atelier-editor-body focus:outline-none',
      },
      handlePaste: (view, event) => {
        const currentId = activeNoteIdRef.current;
        if (!currentId) return false;
        const items = Array.from(event.clipboardData?.items || []);
        const imageFiles = items
          .filter((item) => item.type.startsWith('image/'))
          .map((item) => item.getAsFile())
          .filter((f): f is File => Boolean(f));

        if (imageFiles.length === 0) return false;

        event.preventDefault();
        void onUploadImagesRef.current(currentId, imageFiles).then((saved) => {
          if (saved.length === 0 || view.isDestroyed) return;
          const nodeType = view.state.schema.nodes.notebookImage;
          if (!nodeType) return;
          let tr = view.state.tr;
          for (const att of saved) {
            const imgNode = nodeType.create({
              attachmentId: att.id,
              size: 'md',
              caption: '',
            });
            tr = tr.replaceSelectionWith(imgNode);
          }
          view.dispatch(tr.scrollIntoView());
        });
        return true;
      },
    },
    onUpdate: ({ editor: ed }) => {
      const currentId = activeNoteIdRef.current;
      if (!currentId) return;
      scheduleAutoSave({
        noteId: currentId,
        title: titleRef.current,
        contentHtml: ed.getHTML(),
        contentText: ed.getText(),
      });
    },
  });

  // Đồng bộ nội dung khi người dùng chuyển sang ghi chú khác
  const loadedNoteIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!editor) return;
    if (!note) {
      loadedNoteIdRef.current = null;
      setTitle('');
      setSaveState('saved');
      return;
    }

    if (loadedNoteIdRef.current !== note.id) {
      void flushPendingSave();
      loadedNoteIdRef.current = note.id;
      setTitle(note.title);
      setSaveState('saved');
      editor.commands.setContent(note.contentHtml || '', { emitUpdate: false });
    }
  }, [editor, note, flushPendingSave]);

  const insertUploadedImages = useCallback(
    async (files: File[]) => {
      if (!note || !editor || files.length === 0) return;
      const saved = await onUploadImages(note.id, files);
      for (const att of saved) {
        editor
          .chain()
          .focus()
          .setNotebookImage({
            attachmentId: att.id,
            size: 'md',
            caption: '',
          })
          .createParagraphNear()
          .run();
      }
    },
    [note, editor, onUploadImages]
  );

  const handleTitleChange = (nextTitle: string) => {
    setTitle(nextTitle);
    titleRef.current = nextTitle;
    if (!note || !editor) return;
    scheduleAutoSave({
      noteId: note.id,
      title: nextTitle,
      contentHtml: editor.getHTML(),
      contentText: editor.getText(),
    });
  };

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!note) return;
    if (Array.from(e.dataTransfer.types || []).includes('Files')) {
      dragDepthRef.current += 1;
      setDragActive(true);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setDragActive(false);
    }
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragDepthRef.current = 0;
    setDragActive(false);
    if (!note) return;

    const dropped = Array.from(e.dataTransfer.files || []);
    if (dropped.length === 0) return;

    const images = dropped.filter((f) => f.type.startsWith('image/'));
    const docs = dropped.filter((f) => {
      const lower = f.name.toLowerCase();
      return (
        lower.endsWith('.pdf') ||
        lower.endsWith('.docx') ||
        f.type === 'application/pdf' ||
        f.type ===
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      );
    });

    if (images.length > 0) {
      await insertUploadedImages(images);
    }
    if (docs.length > 0) {
      await onUploadFiles(note.id, docs);
    }
  };

  const handleRunExport = async (kind: 'pdf' | 'docx') => {
    if (!note || !editor || exportingType) return;
    setExportMenuOpen(false);
    setExportingType(kind);
    try {
      await flushPendingSave();
      const snapshot: Note = {
        ...note,
        title: titleRef.current,
        contentHtml: editor.getHTML(),
        contentText: editor.getText(),
      };
      if (kind === 'pdf') {
        await onExportPdf(snapshot);
      } else {
        await onExportDocx(snapshot);
      }
    } finally {
      setExportingType(null);
    }
  };

  if (!note) {
    return (
      <main className="flex h-full flex-col items-center justify-center bg-[#f4f1ea] p-8 text-center dark:bg-[#0d0d11]">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-white shadow-sheet dark:bg-zinc-900 dark:shadow-sheet-dark">
          <NotebookPen className="h-9 w-9 text-accent-600 dark:text-accent-400" />
        </div>
        <h2 className="mt-5 text-xl font-extrabold text-stone-900 dark:text-zinc-50">
          Chào mừng trở lại bàn viết
        </h2>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-stone-500 dark:text-zinc-400">
          Chọn một ghi chú từ cột bên cạnh hoặc mở trang sổ tay mới để bắt đầu
          ghi chép, chèn ảnh và đính kèm tài liệu.
        </p>
        <button
          type="button"
          onClick={onCreateNote}
          className="t-press mt-6 flex min-h-[46px] items-center gap-2 rounded-2xl bg-accent-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-accent-700"
        >
          <Plus className="h-4.5 w-4.5" />
          <span>Tạo ghi chú mới</span>
        </button>
      </main>
    );
  }

  const paperStyle: PaperStyle = note.paperStyle || 'plain';
  const paperClass =
    paperStyle === 'lined'
      ? 'paper-lined'
      : paperStyle === 'dot'
        ? 'paper-dot'
        : 'paper-plain';

  const currentPaperMeta =
    PAPER_STYLE_OPTIONS.find((p) => p.id === paperStyle) ??
    PAPER_STYLE_OPTIONS[0];
  const wordCount = countWords(editor?.getText() ?? note.contentText);

  return (
    <main
      aria-label="Trình soạn thảo ghi chú"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="relative flex h-full flex-col overflow-hidden bg-[#f4f1ea] dark:bg-[#0d0d11]"
    >
      {/* Input ẩn cho chọn nhiều ảnh và ảnh bìa */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={async (e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = '';
          if (files.length > 0) {
            await insertUploadedImages(files);
          }
        }}
      />
      <input
        ref={coverInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) {
            await onUploadImages(note.id, [file], { asCover: true });
          }
        }}
      />

      {/* Thanh tiêu đề trên cùng của Trình soạn thảo */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200/80 bg-[#f9f7f2]/90 px-3 py-2.5 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#131319]/90 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onBackMobile}
            aria-label="Quay lại danh sách ghi chú"
            className="t-press flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-stone-200 bg-white text-stone-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 md:hidden"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          {/* Chọn thư mục cho ghi chú */}
          <div className="relative flex items-center">
            <FolderIcon className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-stone-500 dark:text-zinc-400" />
            <select
              aria-label="Thư mục của ghi chú"
              value={note.folderId ?? ''}
              onChange={(e) =>
                void onUpdateNote(note.id, {
                  folderId: e.target.value || null,
                })
              }
              className="min-h-[40px] max-w-[175px] cursor-pointer appearance-none rounded-xl border border-stone-200/90 bg-white py-1.5 pl-8 pr-7 text-xs font-semibold text-stone-700 outline-none transition hover:border-stone-300 focus:border-accent-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
            >
              <option value="">Chưa phân loại</option>
              {folders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.icon} {folder.name}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-stone-400" />
          </div>

          {/* Trạng thái Auto-save */}
          <span
            aria-live="polite"
            className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold sm:inline-flex ${
              saveState === 'saving'
                ? 'bg-amber-100/90 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                : 'bg-emerald-100/80 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
            }`}
          >
            {saveState === 'saving' ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin" />
                <span>Đang lưu...</span>
              </>
            ) : (
              <>
                <Check className="h-3 w-3 stroke-[2.5]" />
                <span>Đã lưu</span>
              </>
            )}
          </span>
        </div>

        {/* Các hành động trang: Nền giấy, Ảnh bìa, Ghim, Xuất PDF/DOCX, Xóa */}
        <div className="flex items-center gap-1.5">
          {/* Chọn 3 nền giấy sổ tay */}
          <div ref={paperMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setPaperMenuOpen((prev) => !prev)}
              title="Đổi nền giấy sổ tay"
              className="t-press flex min-h-[42px] min-w-[42px] items-center justify-center gap-1.5 rounded-xl border border-stone-200/90 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 md:min-h-[40px]"
            >
              <BookOpen className="h-3.5 w-3.5 text-accent-600 dark:text-accent-400" />
              <span className="hidden lg:inline">{currentPaperMeta.label}</span>
            </button>

            {paperMenuOpen && (
              <div className="glass-popover t-popover absolute right-0 top-12 z-30 w-56 rounded-2xl p-2.5">
                <p className="mb-2 px-1 text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                  Nền giấy sổ tay
                </p>
                <div className="space-y-1">
                  {PAPER_STYLE_OPTIONS.map((opt) => {
                    const active = paperStyle === opt.id;
                    const previewCls =
                      opt.id === 'lined'
                        ? 'paper-lined'
                        : opt.id === 'dot'
                          ? 'paper-dot'
                          : 'paper-plain';
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          void onUpdateNote(note.id, { paperStyle: opt.id });
                          setPaperMenuOpen(false);
                        }}
                        className={`t-press flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition ${
                          active
                            ? 'bg-accent-50 text-accent-700 ring-1 ring-accent-500 dark:bg-accent-500/20 dark:text-accent-200'
                            : 'text-stone-700 hover:bg-stone-100 dark:text-zinc-200 dark:hover:bg-zinc-800'
                        }`}
                      >
                        <span
                          className={`h-8 w-8 shrink-0 rounded-lg border border-stone-300/80 bg-white dark:border-zinc-700 dark:bg-zinc-900 ${previewCls}`}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold">{opt.label}</p>
                          <p className="truncate text-[11px] text-stone-500 dark:text-zinc-400">
                            {opt.description}
                          </p>
                        </div>
                        {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Chọn Ảnh bìa */}
          <button
            type="button"
            onClick={() => coverInputRef.current?.click()}
            title="Chọn hoặc đổi ảnh bìa"
            aria-label="Chọn ảnh bìa"
            className="t-press flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-stone-200/90 bg-white text-stone-700 hover:bg-stone-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 md:h-10 md:w-10"
          >
            <ImageIcon className="h-4 w-4" />
          </button>

          {/* Ghim Yêu thích */}
          <button
            type="button"
            onClick={() =>
              void onUpdateNote(note.id, { isPinned: !note.isPinned })
            }
            title={note.isPinned ? 'Bỏ ghim yêu thích' : 'Ghim vào Yêu thích'}
            aria-label={
              note.isPinned ? 'Bỏ ghim yêu thích' : 'Ghim vào Yêu thích'
            }
            aria-pressed={note.isPinned}
            className={`t-press flex h-[42px] w-[42px] items-center justify-center rounded-xl border transition md:h-10 md:w-10 ${
              note.isPinned
                ? 'border-amber-300 bg-amber-50 text-amber-600 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-400'
                : 'border-stone-200/90 bg-white text-stone-600 hover:bg-stone-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            <Pin className={`h-4 w-4 ${note.isPinned ? 'fill-current' : ''}`} />
          </button>

          {/* Xuất PDF / DOCX */}
          <div ref={exportMenuRef} className="relative">
            <button
              type="button"
              disabled={Boolean(exportingType)}
              onClick={() => setExportMenuOpen((prev) => !prev)}
              className="t-press flex min-h-[42px] min-w-[42px] items-center justify-center gap-1.5 rounded-xl border border-stone-200/90 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-100 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 md:min-h-[40px]"
            >
              {exportingType ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-600" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {exportingType === 'pdf'
                  ? 'Đang xuất PDF...'
                  : exportingType === 'docx'
                    ? 'Đang xuất Word...'
                    : 'Xuất file'}
              </span>
            </button>

            {exportMenuOpen && (
              <div className="glass-popover t-popover absolute right-0 top-12 z-30 w-56 rounded-2xl p-1.5">
                <button
                  type="button"
                  onClick={() => void handleRunExport('pdf')}
                  className="t-press flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-stone-800 hover:bg-stone-100 dark:text-zinc-100 dark:hover:bg-zinc-800"
                >
                  <FileDown className="h-4 w-4 text-rose-500" />
                  <div>
                    <p>Xuất sang PDF (.pdf)</p>
                    <p className="text-[10px] font-normal text-stone-500 dark:text-zinc-400">
                      Giữ chuẩn dấu tiếng Việt &amp; ảnh
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => void handleRunExport('docx')}
                  className="t-press flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-stone-800 hover:bg-stone-100 dark:text-zinc-100 dark:hover:bg-zinc-800"
                >
                  <FileText className="h-4 w-4 text-sky-500" />
                  <div>
                    <p>Xuất sang Word (.docx)</p>
                    <p className="text-[10px] font-normal text-stone-500 dark:text-zinc-400">
                      Checklist, bảng &amp; ảnh PNG nhúng
                    </p>
                  </div>
                </button>
              </div>
            )}
          </div>

          {/* Xóa ghi chú */}
          <button
            type="button"
            onClick={() => onDeleteNote(note)}
            title="Xóa ghi chú"
            aria-label="Xóa ghi chú"
            className="t-press flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-stone-200/90 bg-white text-stone-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-rose-950/60 dark:hover:text-rose-400 md:h-10 md:w-10"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Vùng cuộn của trang sổ tay */}
      <div className="flex-1 overflow-y-auto">
        {/* Thanh công cụ Rich-Text cố định (sticky top-0) bằng Liquid Glass */}
        <RichToolbar
          editor={editor}
          onTriggerImageUpload={() => imageInputRef.current?.click()}
        />

        {/* Tờ giấy sổ tay nổi trên nền studio */}
        <div className="mx-auto max-w-4xl px-3 pb-16 pt-4 sm:px-6 sm:pt-6">
          <article
            className={`overflow-hidden rounded-3xl border border-stone-200/85 bg-[#ffffff] shadow-sheet dark:border-zinc-800/90 dark:bg-[#17171d] dark:shadow-sheet-dark ${paperClass}`}
          >
            {/* Ảnh bìa trang ghi chú (nếu có) */}
            {coverUrl && (
              <div className="group relative h-48 w-full overflow-hidden border-b border-stone-200/70 bg-stone-100 dark:border-zinc-800 dark:bg-zinc-900 sm:h-60">
                <img
                  src={coverUrl}
                  alt="Ảnh bìa trang ghi chú"
                  onClick={() => {
                    if (note.coverImageId) {
                      onOpenLightbox(note.coverImageId, title || 'Ảnh bìa');
                    }
                  }}
                  className="h-full w-full cursor-zoom-in object-cover"
                />
                <div className="glass-hud absolute right-3 top-3 flex items-center gap-1.5 rounded-2xl p-1 text-white opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={() => coverInputRef.current?.click()}
                    className="t-press flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold hover:bg-white/15"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>Đổi bìa</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onRemoveCoverImage(note.id)}
                    aria-label="Gỡ ảnh bìa"
                    className="t-press flex h-8 w-8 items-center justify-center rounded-xl text-rose-300 hover:bg-rose-500/30 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            <div className="px-5 py-6 sm:px-10 sm:py-9">
              {/* Tiêu đề ghi chú */}
              <input
                type="text"
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Tiêu đề trang sổ tay..."
                aria-label="Tiêu đề ghi chú"
                className="w-full bg-transparent text-2xl font-extrabold tracking-tight text-stone-900 outline-none placeholder:text-stone-300 dark:text-zinc-50 dark:placeholder:text-zinc-700 sm:text-3xl"
              />

              {/* Thông tin meta nhẹ */}
              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-stone-200/75 pb-4 text-xs text-stone-500 dark:border-zinc-800/80 dark:text-zinc-400">
                <span>Cập nhật: {formatFullDateTime(note.updatedAt)}</span>
                <span>{wordCount} từ</span>
                <span className="sm:hidden">
                  {saveState === 'saving' ? '• Đang lưu...' : '• Đã lưu'}
                </span>
              </div>

              {/* Nội dung Rich-Text Tiptap v3 */}
              <div className="atelier-editor mt-5">
                <EditorContent editor={editor} />
              </div>

              {/* Khu vực đính kèm tài liệu .pdf / .docx */}
              <NoteAttachmentsTray
                attachments={fileAttachments}
                onUploadFiles={(files) => onUploadFiles(note.id, files)}
                onPreviewFile={onPreviewFile}
                onRemoveFile={(attId) => onRemoveFile(note.id, attId)}
              />
            </div>
          </article>
        </div>
      </div>

      {/* Lớp phủ Dropzone Liquid Glass khi kéo thả ảnh hoặc tài liệu vào trang */}
      {dragActive && (
        <div className="glass-backdrop t-backdrop pointer-events-none absolute inset-0 z-40 flex items-center justify-center p-6">
          <div className="glass-modal flex max-w-md flex-col items-center rounded-3xl border-2 border-dashed border-accent-500 px-8 py-10 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-accent-600 text-white shadow-lg">
              <UploadCloud className="h-8 w-8" />
            </div>
            <h3 className="mt-4 text-lg font-extrabold text-stone-900 dark:text-zinc-50">
              Thả ảnh hoặc tài liệu vào đây
            </h3>
            <p className="mt-1.5 text-sm text-stone-600 dark:text-zinc-300">
              Hình ảnh sẽ tự động nén tối ưu (≤ 1600px) và chèn vào trang; tệp
              .pdf / .docx sẽ lưu vào mục đính kèm.
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
