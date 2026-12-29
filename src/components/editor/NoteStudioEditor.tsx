import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type DragEvent,
} from 'react';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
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
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Download,
  FileDown,
  FileText,
  Folder as FolderIcon,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Lock,
  LockOpen,
  NotebookPen,
  Pin,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  UploadCloud,
  WifiOff,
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
import {
  BACKDROP_VARIANTS,
  NOTE_SWITCH_VARIANTS,
  POPOVER_VARIANTS,
  SPRING_TAB,
} from '../../utils/motionPresets';
import {
  AiAssistantPopover,
  type AiSelectionSnapshot,
} from './AiAssistantPopover';
import { NotebookCodeBlock } from './NotebookCodeBlock';
import { NotebookImageNode } from './NotebookImageNode';
import { NoteAttachmentsTray } from './NoteAttachmentsTray';
import { NoteTagBar } from './NoteTagBar';
import { RichToolbar } from './RichToolbar';
import {
  SlashCommandMenu,
  filterSlashCommands,
  type SlashCommandItem,
} from './SlashCommandMenu';

interface NoteStudioEditorProps {
  note: Note | null;
  folders: Folder[];
  allExistingTags: string[];
  fileAttachments: Attachment[];
  isOnline: boolean;
  aiApiKey: string;
  aiModel: string;
  hasAiApiKey: boolean;
  onOpenAiSettings: () => void;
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
        | 'tags'
      >
    >
  ) => Promise<void>;
  onMoveToTrash: (note: Note) => Promise<void>;
  onRestoreNote: (note: Note) => Promise<void>;
  onPermanentDeleteNote: (note: Note) => void;
  onRequestLockNote: (note: Note) => void;
  onLockNow: (noteId: string) => void;
  onRemoveLockPermanently: (noteId: string) => void;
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

interface SlashState {
  open: boolean;
  query: string;
  range: { from: number; to: number };
  coords: { top: number; left: number };
  selectedIndex: number;
}

const AUTOSAVE_DELAY_MS = 800;

const INITIAL_SLASH_STATE: SlashState = {
  open: false,
  query: '',
  range: { from: 0, to: 0 },
  coords: { top: 0, left: 0 },
  selectedIndex: 0,
};

interface NotePaperSheetProps {
  note: Note;
  isTrashed: boolean;
  saveState: 'saved' | 'saving';
  allExistingTags: string[];
  fileAttachments: Attachment[];
  editor: Editor | null;
  onMountSync: (note: Note) => void;
  onTitleEdit: (noteId: string, nextTitle: string) => void;
  onChangeTags: (noteId: string, nextTags: string[]) => void;
  onChangePaperStyle: (noteId: string, style: PaperStyle) => void;
  onPickCover: () => void;
  onRemoveCover: (noteId: string) => void;
  onOpenLightbox: (attachmentId: string, caption?: string) => void;
  onUploadFiles: (noteId: string, files: File[]) => Promise<void>;
  onPreviewFile: (attachment: Attachment) => void;
  onRemoveFile: (noteId: string, attachmentId: string) => Promise<void>;
}

/**
 * Tờ giấy sổ tay được bọc trong AnimatePresence mode="wait" (key={note.id}).
 * Khi chuyển ghi chú: tờ cũ fade + trượt nhẹ -4px trong 90ms (với props đóng băng không chớp nội dung),
 * rồi tờ mới gắn DOM Tiptap đồng bộ trước khi vẽ và fade + trượt 6px -> 0 trong 180ms.
 */
function NotePaperSheet({
  note,
  isTrashed,
  saveState,
  allExistingTags,
  fileAttachments,
  editor,
  onMountSync,
  onTitleEdit,
  onChangeTags,
  onChangePaperStyle,
  onPickCover,
  onRemoveCover,
  onOpenLightbox,
  onUploadFiles,
  onPreviewFile,
  onRemoveFile,
}: NotePaperSheetProps) {
  const [localTitle, setLocalTitle] = useState(note.title);
  const { url: coverUrl } = useObjectUrl(note.coverImageId);

  const onMountSyncRef = useRef(onMountSync);
  onMountSyncRef.current = onMountSync;

  const initialNoteRef = useRef(note);

  useLayoutEffect(() => {
    if (!editor) return;
    onMountSyncRef.current(initialNoteRef.current);
  }, [editor]);

  const paperStyle: PaperStyle = note.paperStyle || 'plain';
  const paperClass =
    paperStyle === 'lined'
      ? 'paper-lined'
      : paperStyle === 'dot'
        ? 'paper-dot'
        : 'paper-plain';

  const wordCount = countWords(editor?.getText() ?? note.contentText);
  const noteTags = Array.isArray(note.tags) ? note.tags : [];

  return (
    <motion.article
      variants={NOTE_SWITCH_VARIANTS}
      initial="initial"
      animate="animate"
      exit="exit"
      className={`overflow-hidden rounded-3xl border border-stone-200/85 bg-[#ffffff] shadow-sheet transition-colors duration-200 dark:border-zinc-800/90 dark:bg-[#17171d] dark:shadow-sheet-dark ${paperClass}`}
    >
      {/* Ảnh bìa trang ghi chú (nếu có) */}
      {coverUrl && (
        <div className="group relative h-48 w-full overflow-hidden border-b border-stone-200/70 bg-stone-100 dark:border-zinc-800 dark:bg-zinc-900 sm:h-60">
          <img
            src={coverUrl}
            alt="Ảnh bìa trang ghi chú"
            onClick={() => {
              if (note.coverImageId) {
                onOpenLightbox(note.coverImageId, localTitle || 'Ảnh bìa');
              }
            }}
            className="h-full w-full cursor-zoom-in object-cover"
          />
          {!isTrashed && (
            <div className="glass-hud absolute right-3 top-3 flex items-center gap-1.5 rounded-2xl p-1 text-white opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
              <button
                type="button"
                onClick={onPickCover}
                className="t-press flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold hover:bg-white/15"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Đổi bìa</span>
              </button>
              <button
                type="button"
                onClick={() => onRemoveCover(note.id)}
                aria-label="Gỡ ảnh bìa"
                className="t-press flex h-8 w-8 items-center justify-center rounded-xl text-rose-300 hover:bg-rose-500/30 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}

      <div className="px-5 py-6 sm:px-10 sm:py-9">
        {/* Tiêu đề ghi chú */}
        <input
          type="text"
          readOnly={isTrashed}
          value={localTitle}
          onChange={(e) => {
            const val = e.target.value;
            setLocalTitle(val);
            onTitleEdit(note.id, val);
          }}
          placeholder="Tiêu đề trang sổ tay..."
          aria-label="Tiêu đề ghi chú"
          className="w-full bg-transparent text-2xl font-extrabold tracking-tight text-stone-900 outline-none placeholder:text-stone-300 dark:text-zinc-50 dark:placeholder:text-zinc-700 sm:text-3xl"
        />

        {/* Khu vực gắn / xóa nhiều Thẻ (Tags) ngay dưới tiêu đề */}
        <NoteTagBar
          tags={noteTags}
          allExistingTags={allExistingTags}
          disabled={isTrashed}
          onChangeTags={(nextTags) => onChangeTags(note.id, nextTags)}
        />

        {/* Thanh meta + Nút chọn Kiểu giấy (Trơn / Kẻ ngang / Lưới chấm) trượt mượt bằng layoutId */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-b border-stone-200/75 pb-4 text-xs text-stone-500 dark:border-zinc-800/80 dark:text-zinc-400">
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
            <span>Cập nhật: {formatFullDateTime(note.updatedAt)}</span>
            <span>{wordCount} từ</span>
            {!isTrashed && (
              <span className="hidden text-stone-400 dark:text-zinc-500 xl:inline">
                • Gõ{' '}
                <kbd className="rounded bg-stone-100 px-1 py-0.5 font-mono text-[10px] dark:bg-zinc-800">
                  /
                </kbd>{' '}
                chèn nhanh
              </span>
            )}
            {!isTrashed && (
              <span className="sm:hidden">
                {saveState === 'saving' ? '• Đang lưu...' : '• Đã lưu'}
              </span>
            )}
          </div>

          {!isTrashed && (
            <div
              role="group"
              aria-label="Kiểu giấy sổ tay"
              className="inline-flex items-center rounded-xl bg-stone-100/90 p-0.5 ring-1 ring-stone-200/70 dark:bg-zinc-900/90 dark:ring-zinc-800"
            >
              {PAPER_STYLE_OPTIONS.map((opt) => {
                const active = paperStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangePaperStyle(note.id, opt.id)}
                    className={`relative rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                      active
                        ? 'text-accent-700 dark:text-accent-200'
                        : 'text-stone-500 hover:text-stone-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="paper-style-indicator"
                        transition={SPRING_TAB}
                        className="absolute inset-0 rounded-lg bg-white shadow-sm ring-1 ring-stone-200/80 dark:bg-zinc-800 dark:ring-zinc-700"
                      />
                    )}
                    <span className="relative z-10 whitespace-nowrap">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Nội dung Rich-Text Tiptap v3 */}
        <div className="atelier-editor mt-5">
          <EditorContent editor={editor} />
        </div>

        {/* Khu vực đính kèm tài liệu .pdf / .docx */}
        {(!isTrashed || fileAttachments.length > 0) && (
          <NoteAttachmentsTray
            attachments={fileAttachments}
            readOnly={isTrashed}
            onUploadFiles={(files) =>
              isTrashed ? Promise.resolve() : onUploadFiles(note.id, files)
            }
            onPreviewFile={onPreviewFile}
            onRemoveFile={(attId) =>
              isTrashed ? Promise.resolve() : onRemoveFile(note.id, attId)
            }
          />
        )}
      </div>
    </motion.article>
  );
}

export function NoteStudioEditor({
  note,
  folders,
  allExistingTags,
  fileAttachments,
  isOnline,
  aiApiKey,
  aiModel,
  hasAiApiKey,
  onOpenAiSettings,
  onUpdateNote,
  onMoveToTrash,
  onRestoreNote,
  onPermanentDeleteNote,
  onRequestLockNote,
  onLockNow,
  onRemoveLockPermanently,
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
  const isTrashed = Boolean(note && typeof note.deletedAt === 'number');
  const isEncryptedNote = Boolean(note?.isLocked);

  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [dragActive, setDragActive] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [lockMenuOpen, setLockMenuOpen] = useState(false);
  const [aiMenuOpen, setAiMenuOpen] = useState(false);
  const [aiSelectionSnapshot, setAiSelectionSnapshot] =
    useState<AiSelectionSnapshot | null>(null);
  const [hasActiveSelection, setHasActiveSelection] = useState(false);
  const [exportingType, setExportingType] = useState<'pdf' | 'docx' | null>(
    null
  );
  const [slashState, setSlashState] = useState<SlashState>(INITIAL_SLASH_STATE);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const lockMenuRef = useRef<HTMLDivElement>(null);
  const aiMenuRef = useRef<HTMLDivElement>(null);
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

  const isSyncingContentRef = useRef(false);
  const loadedNoteIdRef = useRef<string | null>(null);

  const isTrashedRef = useRef(isTrashed);
  isTrashedRef.current = isTrashed;

  const titleRef = useRef(note?.title ?? '');

  const slashStateRef = useRef(slashState);
  slashStateRef.current = slashState;

  const onOpenLightboxRef = useRef(onOpenLightbox);
  onOpenLightboxRef.current = onOpenLightbox;

  const onRemoveImageRef = useRef(onRemoveImage);
  onRemoveImageRef.current = onRemoveImage;

  const onUploadImagesRef = useRef(onUploadImages);
  onUploadImagesRef.current = onUploadImages;

  const filteredSlashItems = filterSlashCommands(slashState.query);
  const filteredSlashItemsRef = useRef(filteredSlashItems);
  filteredSlashItemsRef.current = filteredSlashItems;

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

  // Đóng dropdown xuất file / khóa / AI khi bấm ra ngoài
  useEffect(() => {
    if (!exportMenuOpen && !lockMenuOpen && !aiMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (exportMenuRef.current && !exportMenuRef.current.contains(target)) {
        setExportMenuOpen(false);
      }
      if (lockMenuRef.current && !lockMenuRef.current.contains(target)) {
        setLockMenuOpen(false);
      }
      if (aiMenuRef.current && !aiMenuRef.current.contains(target)) {
        setAiMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [exportMenuOpen, lockMenuOpen, aiMenuOpen]);

  // Tự đóng popover AI nếu mất kết nối mạng đột ngột
  useEffect(() => {
    if (!isOnline && aiMenuOpen) {
      setAiMenuOpen(false);
    }
  }, [isOnline, aiMenuOpen]);

  // Ngay lập tức xả bản nháp auto-save của ghi chú cũ mỗi khi đổi sang ghi chú khác
  useEffect(() => {
    void flushPendingSave();
    setSlashState(INITIAL_SLASH_STATE);
    setAiMenuOpen(false);
    if (!note) {
      loadedNoteIdRef.current = null;
      titleRef.current = '';
      setSaveState('saved');
    }
  }, [note?.id, flushPendingSave]);

  // Lưu ngay nếu component unmount khi đang chờ debounce
  useEffect(() => {
    return () => {
      void flushPendingSave();
    };
  }, [flushPendingSave]);

  const editor = useEditor({
    editable: !isTrashed,
    extensions: [
      StarterKit.configure({
        underline: false,
        codeBlock: false,
      }),
      NotebookCodeBlock.configure({
        enableTabIndentation: true,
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
          'Bắt đầu viết ghi chú... Gõ "/" để chèn nhanh tiêu đề, checklist, trích dẫn hoặc khối mã; dán ảnh trực tiếp bằng Ctrl+V.',
      }),
      NotebookImageNode.configure({
        onOpenLightbox: (attachmentId, caption) => {
          onOpenLightboxRef.current(attachmentId, caption);
        },
        onRemoveImage: (attachmentId) => {
          const currentId = activeNoteIdRef.current;
          if (currentId && !isTrashedRef.current) {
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
      handleKeyDown: (_view, event) => {
        const currentSlash = slashStateRef.current;
        if (!currentSlash.open) return false;
        const items = filteredSlashItemsRef.current;

        if (event.key === 'Escape') {
          event.preventDefault();
          setSlashState(INITIAL_SLASH_STATE);
          return true;
        }
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          if (items.length > 0) {
            setSlashState((prev) => ({
              ...prev,
              selectedIndex: (prev.selectedIndex + 1) % items.length,
            }));
          }
          return true;
        }
        if (event.key === 'ArrowUp') {
          event.preventDefault();
          if (items.length > 0) {
            setSlashState((prev) => ({
              ...prev,
              selectedIndex:
                (prev.selectedIndex - 1 + items.length) % items.length,
            }));
          }
          return true;
        }
        if (event.key === 'Enter') {
          const picked = items[currentSlash.selectedIndex];
          if (picked && editorRef.current) {
            event.preventDefault();
            picked.run(editorRef.current, currentSlash.range);
            setSlashState(INITIAL_SLASH_STATE);
            return true;
          }
        }
        return false;
      },
      handlePaste: (view, event) => {
        const currentId = activeNoteIdRef.current;
        if (!currentId || isTrashedRef.current) return false;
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
      if (isSyncingContentRef.current || isTrashedRef.current) return;
      const loadedId = loadedNoteIdRef.current;
      if (!loadedId || loadedId !== activeNoteIdRef.current) return;
      scheduleAutoSave({
        noteId: loadedId,
        title: titleRef.current,
        contentHtml: ed.getHTML(),
        contentText: ed.getText(),
      });
    },
  });

  const editorRef = useRef(editor);
  editorRef.current = editor;

  // Đồng bộ nội dung Tiptap đúng lúc tờ giấy mới mount trong AnimatePresence mode="wait"
  const handleMountSync = useCallback(
    (targetNote: Note) => {
      const ed = editorRef.current;
      if (!ed || ed.isDestroyed) return;
      isSyncingContentRef.current = true;
      try {
        loadedNoteIdRef.current = targetNote.id;
        titleRef.current = targetNote.title;
        setSaveState('saved');
        setSlashState(INITIAL_SLASH_STATE);
        ed.commands.setContent(targetNote.contentHtml || '', {
          emitUpdate: false,
        });
      } finally {
        isSyncingContentRef.current = false;
      }
    },
    []
  );

  // Theo dõi xem người dùng có đang bôi đen đoạn văn bản hay không để gợi ý dùng Trợ lý AI
  useEffect(() => {
    if (!editor) return;
    const syncSelectionFlag = () => {
      const { from, to, empty } = editor.state.selection;
      if (empty) {
        setHasActiveSelection(false);
        return;
      }
      const selected = editor.state.doc.textBetween(from, to, '\n').trim();
      setHasActiveSelection(selected.length > 0);
    };
    editor.on('selectionUpdate', syncSelectionFlag);
    return () => {
      editor.off('selectionUpdate', syncSelectionFlag);
    };
  }, [editor]);

  // Cập nhật chế độ chỉ đọc khi xem ghi chú trong Thùng rác
  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!isTrashed);
    if (isTrashed) {
      setSlashState(INITIAL_SLASH_STATE);
    }
  }, [editor, isTrashed]);

  // Phát hiện lệnh `/` ở đầu dòng hoặc ngay sau khoảng trắng
  useEffect(() => {
    if (!editor) return;

    const evaluateSlashMenu = () => {
      if (isTrashedRef.current || !editor.isEditable || !editor.isFocused) {
        setSlashState((prev) => (prev.open ? INITIAL_SLASH_STATE : prev));
        return;
      }

      const { selection } = editor.state;
      if (!selection.empty || editor.isActive('codeBlock')) {
        setSlashState((prev) => (prev.open ? INITIAL_SLASH_STATE : prev));
        return;
      }

      const { $from, from } = selection;
      const blockStart = $from.start();
      const textBefore = editor.state.doc.textBetween(
        blockStart,
        from,
        '\n',
        '\uFFFC'
      );

      const match = /(?:^|\s)\/([^\s]*)$/.exec(textBefore);
      if (!match) {
        setSlashState((prev) => (prev.open ? INITIAL_SLASH_STATE : prev));
        return;
      }

      const query = match[1] ?? '';
      const slashCharOffset = match[0].lastIndexOf('/');
      const triggerLen = match[0].length - slashCharOffset;
      const range = { from: from - triggerLen, to: from };

      try {
        const caretCoords = editor.view.coordsAtPos(from);
        const menuWidth = 288;
        const menuHeight = 310;
        const left = Math.min(
          Math.max(12, caretCoords.left),
          Math.max(12, window.innerWidth - menuWidth - 12)
        );
        const top =
          caretCoords.bottom + 8 + menuHeight > window.innerHeight
            ? Math.max(12, caretCoords.top - menuHeight - 8)
            : caretCoords.bottom + 8;

        setSlashState((prev) => ({
          open: true,
          query,
          range,
          coords: { top, left },
          selectedIndex: prev.query === query ? prev.selectedIndex : 0,
        }));
      } catch {
        setSlashState(INITIAL_SLASH_STATE);
      }
    };

    const handleBlur = () => {
      window.setTimeout(() => {
        setSlashState((prev) => (prev.open ? INITIAL_SLASH_STATE : prev));
      }, 150);
    };

    editor.on('update', evaluateSlashMenu);
    editor.on('selectionUpdate', evaluateSlashMenu);
    editor.on('blur', handleBlur);

    return () => {
      editor.off('update', evaluateSlashMenu);
      editor.off('selectionUpdate', evaluateSlashMenu);
      editor.off('blur', handleBlur);
    };
  }, [editor]);

  const handleSelectSlashItem = useCallback(
    (item: SlashCommandItem) => {
      if (!editor) return;
      item.run(editor, slashStateRef.current.range);
      setSlashState(INITIAL_SLASH_STATE);
    },
    [editor]
  );

  const insertUploadedImages = useCallback(
    async (files: File[]) => {
      if (!note || !editor || files.length === 0 || isTrashed) return;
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
    [note, editor, isTrashed, onUploadImages]
  );

  const handleTitleEdit = useCallback(
    (noteId: string, nextTitle: string) => {
      if (isTrashedRef.current || isSyncingContentRef.current) return;
      const ed = editorRef.current;
      if (!ed || loadedNoteIdRef.current !== noteId) return;
      titleRef.current = nextTitle;
      scheduleAutoSave({
        noteId,
        title: nextTitle,
        contentHtml: ed.getHTML(),
        contentText: ed.getText(),
      });
    },
    [scheduleAutoSave]
  );

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!note || isTrashed) return;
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
    if (!note || isTrashed) return;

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

  const handleToggleAiPopover = () => {
    if (!isOnline || !editor) return;
    if (aiMenuOpen) {
      setAiMenuOpen(false);
      return;
    }
    const { from, to, empty } = editor.state.selection;
    if (!empty) {
      const text = editor.state.doc.textBetween(from, to, '\n');
      setAiSelectionSnapshot(text.trim() ? { from, to, text } : null);
    } else {
      setAiSelectionSnapshot(null);
    }
    setExportMenuOpen(false);
    setLockMenuOpen(false);
    setAiMenuOpen(true);
  };

  const handleAiInsertAtEnd = (safeHtml: string) => {
    if (!editor || isTrashed) return;
    const endPos = editor.state.doc.content.size;
    editor.chain().focus('end').insertContentAt(endPos, safeHtml).run();
  };

  const handleAiReplaceContent = (
    safeHtml: string,
    selectionRange: { from: number; to: number } | null
  ) => {
    if (!editor || isTrashed) return;
    if (selectionRange) {
      editor.chain().focus().insertContentAt(selectionRange, safeHtml).run();
    } else {
      editor.commands.setContent(safeHtml, { emitUpdate: true });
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
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col items-center"
        >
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
        </motion.div>
      </main>
    );
  }

  return (
    <main
      aria-label="Trình soạn thảo ghi chú"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="relative flex h-full flex-col overflow-hidden bg-[#f4f1ea] dark:bg-[#0d0d11]"
    >
      {/* Input ẩn cho chọn nhiều ảnh, ảnh bìa & tệp PDF/DOCX */}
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
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="hidden"
        onChange={async (e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = '';
          if (files.length > 0) {
            await onUploadFiles(note.id, files);
          }
        }}
      />

      {/* Thanh tiêu đề trên cùng của Trình soạn thảo (z-30 để popover AI/Xuất/Khóa luôn nổi trên thanh công cụ dính & trang giấy) */}
      <header className="relative z-30 flex flex-wrap items-center justify-between gap-2 border-b border-stone-200/80 bg-[#f9f7f2]/90 px-3 py-2.5 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#131319]/90 sm:px-5 lg:flex-nowrap">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onBackMobile}
            aria-label="Quay lại danh sách ghi chú"
            className="t-press flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-stone-200 bg-white text-stone-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 md:hidden"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          {/* Ô chọn thư mục rộng rãi hiển thị rõ tên thư mục */}
          <div className="relative flex min-w-0 items-center">
            <FolderIcon className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-stone-500 dark:text-zinc-400" />
            <select
              aria-label="Thư mục của ghi chú"
              disabled={isTrashed}
              value={note.folderId ?? ''}
              onChange={(e) =>
                void onUpdateNote(note.id, {
                  folderId: e.target.value || null,
                })
              }
              className="min-h-[40px] min-w-[185px] max-w-[235px] cursor-pointer appearance-none rounded-xl border border-stone-200/90 bg-white py-1.5 pl-8 pr-8 text-xs font-semibold text-stone-700 outline-none transition hover:border-stone-300 focus:border-accent-500 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 xl:min-w-[225px] xl:max-w-[310px]"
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
          {!isTrashed && (
            <span
              aria-live="polite"
              className={`hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold sm:inline-flex ${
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
          )}
        </div>

        {/* Các hành động trang */}
        {isTrashed ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void onRestoreNote(note)}
              className="t-press flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Khôi phục</span>
            </button>
            <button
              type="button"
              onClick={() => onPermanentDeleteNote(note)}
              className="t-press flex min-h-[40px] items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-rose-700"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Xóa vĩnh viễn</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            {/* Nút Trợ lý AI (✨) — tự vô hiệu hóa khi ngoại tuyến, giữ gọn trên 1 hàng */}
            <div ref={aiMenuRef} className="group/ai relative">
              <button
                type="button"
                disabled={!isOnline}
                onMouseDown={(e) => {
                  // Giữ nguyên vùng đang bôi đen trong Tiptap khi bấm ✨
                  if (isOnline) e.preventDefault();
                }}
                onClick={handleToggleAiPopover}
                title={
                  isOnline
                    ? 'Trợ lý AI (Gemini) — Tóm tắt, sửa chữ, viết tiếp, checklist'
                    : 'Cần kết nối mạng để dùng AI'
                }
                aria-label={
                  isOnline ? 'Trợ lý AI' : 'Cần kết nối mạng để dùng AI'
                }
                aria-expanded={aiMenuOpen}
                className={`t-press relative flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-2.5 py-1.5 text-xs font-bold transition md:min-h-[40px] ${
                  !isOnline
                    ? 'cursor-not-allowed border-stone-200/80 bg-stone-100/90 text-stone-400 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-500'
                    : aiMenuOpen
                      ? 'border-accent-500 bg-accent-600 text-white shadow-sm'
                      : 'border-accent-200/90 bg-accent-50/90 text-accent-700 hover:border-accent-400 hover:bg-accent-100/90 dark:border-accent-500/30 dark:bg-accent-500/15 dark:text-accent-300 dark:hover:bg-accent-500/25'
                }`}
              >
                {isOnline ? (
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <WifiOff className="h-3.5 w-3.5 shrink-0" />
                )}
                <span className="hidden lg:inline">AI</span>
                {isOnline && hasActiveSelection && (
                  <span
                    aria-hidden="true"
                    className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-accent-500 ring-2 ring-white dark:ring-zinc-900"
                  />
                )}
              </button>

              {!isOnline && (
                <span
                  role="tooltip"
                  className="pointer-events-none absolute right-0 top-12 z-40 hidden whitespace-nowrap rounded-xl bg-zinc-900 px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-lg group-hover/ai:block dark:bg-zinc-800"
                >
                  Cần kết nối mạng để dùng AI
                </span>
              )}

              <AiAssistantPopover
                open={aiMenuOpen && isOnline}
                isOnline={isOnline}
                apiKey={aiApiKey}
                model={aiModel}
                hasApiKey={hasAiApiKey}
                isEncryptedNote={isEncryptedNote}
                noteTitle={titleRef.current}
                fullText={editor?.getText() ?? note.contentText}
                selection={aiSelectionSnapshot}
                onInsertAtEnd={handleAiInsertAtEnd}
                onReplaceContent={handleAiReplaceContent}
                onOpenAiSettings={onOpenAiSettings}
                onClose={() => setAiMenuOpen(false)}
              />
            </div>

            {/* Nút Khóa ghi chú / Khóa ngay (mã hóa cục bộ AES-256-GCM) */}
            {isEncryptedNote ? (
              <div ref={lockMenuRef} className="relative flex items-center">
                <button
                  type="button"
                  onClick={async () => {
                    await flushPendingSave();
                    onLockNow(note.id);
                  }}
                  title="Khóa ngay ghi chú này"
                  className="t-press flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-l-xl bg-amber-500/15 px-2.5 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-500/25 dark:bg-amber-500/20 dark:text-amber-200 dark:hover:bg-amber-500/30 md:min-h-[40px]"
                >
                  <Lock className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden xl:inline">Khóa ngay</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLockMenuOpen((prev) => !prev)}
                  title="Tùy chọn khóa ghi chú"
                  aria-label="Tùy chọn khóa ghi chú"
                  aria-expanded={lockMenuOpen}
                  className="t-press flex min-h-[42px] w-7 items-center justify-center rounded-r-xl border-l border-amber-500/25 bg-amber-500/15 text-amber-800 hover:bg-amber-500/25 dark:bg-amber-500/20 dark:text-amber-200 md:min-h-[40px]"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>

                <AnimatePresence>
                  {lockMenuOpen && (
                    <motion.div
                      variants={POPOVER_VARIANTS}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                      className="glass-popover absolute right-0 top-12 z-30 w-56 origin-top-right rounded-2xl p-1.5"
                    >
                      <button
                        type="button"
                        onClick={async () => {
                          setLockMenuOpen(false);
                          await flushPendingSave();
                          onLockNow(note.id);
                        }}
                        className="t-press flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-stone-800 hover:bg-stone-100 dark:text-zinc-100 dark:hover:bg-zinc-800"
                      >
                        <Lock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                        <span>Khóa lại ngay bây giờ</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          setLockMenuOpen(false);
                          await flushPendingSave();
                          onRemoveLockPermanently(note.id);
                        }}
                        className="t-press flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/50"
                      >
                        <LockOpen className="h-4 w-4" />
                        <span>Gỡ mã hóa khỏi ghi chú này</span>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  await flushPendingSave();
                  onRequestLockNote(note);
                }}
                title="Khóa ghi chú bằng mật khẩu cục bộ"
                aria-label="Khóa ghi chú"
                className="t-press flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-stone-200/90 bg-white text-stone-700 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-amber-700/60 dark:hover:bg-amber-950/50 dark:hover:text-amber-300 md:h-10 md:w-10"
              >
                <Lock className="h-4 w-4" />
              </button>
            )}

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
              <Pin
                className={`h-4 w-4 ${note.isPinned ? 'fill-current' : ''}`}
              />
            </button>

            {/* Xuất PDF / DOCX */}
            <div ref={exportMenuRef} className="relative">
              <button
                type="button"
                disabled={Boolean(exportingType)}
                onClick={() => setExportMenuOpen((prev) => !prev)}
                className="t-press flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-stone-200/90 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-100 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 md:min-h-[40px]"
              >
                {exportingType ? (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-accent-600" />
                ) : (
                  <Download className="h-3.5 w-3.5 shrink-0" />
                )}
                <span className="hidden sm:inline">
                  {exportingType === 'pdf'
                    ? 'Đang xuất PDF...'
                    : exportingType === 'docx'
                      ? 'Đang xuất Word...'
                      : 'Xuất file'}
                </span>
              </button>

              <AnimatePresence>
                {exportMenuOpen && (
                  <motion.div
                    variants={POPOVER_VARIANTS}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="glass-popover absolute right-0 top-12 z-30 w-56 origin-top-right rounded-2xl p-1.5"
                  >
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
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Chuyển ghi chú vào Thùng rác */}
            <button
              type="button"
              onClick={async () => {
                await flushPendingSave();
                await onMoveToTrash(note);
              }}
              title="Chuyển vào Thùng rác"
              aria-label="Chuyển ghi chú vào Thùng rác"
              className="t-press flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-stone-200/90 bg-white text-stone-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-rose-950/60 dark:hover:text-rose-400 md:h-10 md:w-10"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        )}
      </header>

      {/* Vùng cuộn của trang sổ tay */}
      <div className="flex-1 overflow-y-auto">
        {isTrashed ? (
          <div className="mx-auto max-w-4xl px-3 pt-4 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/80 bg-amber-50/90 px-4 py-3 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
              <span>
                <strong>Ghi chú này đang nằm trong Thùng rác.</strong> Hãy bấm{' '}
                <strong>Khôi phục</strong> nếu bạn muốn tiếp tục chỉnh sửa.
              </span>
            </div>
          </div>
        ) : (
          <RichToolbar
            editor={editor}
            onTriggerImageUpload={() => imageInputRef.current?.click()}
            onTriggerFileUpload={() => fileInputRef.current?.click()}
          />
        )}

        {/* Chuyển đổi mượt (fade + trượt nhẹ 6px) khi đổi ghi chú */}
        <div className="mx-auto max-w-4xl px-3 pb-16 pt-4 sm:px-6 sm:pt-5">
          <AnimatePresence mode="wait" initial={false}>
            <NotePaperSheet
              key={note.id}
              note={note}
              isTrashed={isTrashed}
              saveState={saveState}
              allExistingTags={allExistingTags}
              fileAttachments={fileAttachments}
              editor={editor}
              onMountSync={handleMountSync}
              onTitleEdit={handleTitleEdit}
              onChangeTags={(noteId, nextTags) =>
                void onUpdateNote(noteId, { tags: nextTags })
              }
              onChangePaperStyle={(noteId, style) =>
                void onUpdateNote(noteId, { paperStyle: style })
              }
              onPickCover={() => coverInputRef.current?.click()}
              onRemoveCover={(noteId) => void onRemoveCoverImage(noteId)}
              onOpenLightbox={onOpenLightbox}
              onUploadFiles={onUploadFiles}
              onPreviewFile={onPreviewFile}
              onRemoveFile={onRemoveFile}
            />
          </AnimatePresence>
        </div>
      </div>

      {/* Menu Slash Commands (/) nổi ngay vị trí con trỏ */}
      <SlashCommandMenu
        open={slashState.open}
        coords={slashState.coords}
        items={filteredSlashItems}
        selectedIndex={slashState.selectedIndex}
        onSelect={handleSelectSlashItem}
        onHoverIndex={(idx) =>
          setSlashState((prev) => ({ ...prev, selectedIndex: idx }))
        }
      />

      {/* Lớp phủ Dropzone Liquid Glass khi kéo thả ảnh hoặc tài liệu vào trang */}
      <AnimatePresence>
        {dragActive && !isTrashed && (
          <motion.div
            variants={BACKDROP_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            className="glass-backdrop pointer-events-none absolute inset-0 z-40 flex items-center justify-center p-6"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="glass-modal flex max-w-md flex-col items-center rounded-3xl border-2 border-dashed border-accent-500 px-8 py-10 text-center"
            >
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
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
