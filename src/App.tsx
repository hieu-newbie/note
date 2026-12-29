import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { MotionConfig } from 'framer-motion';
import { AlertCircle, Loader2, Menu, RefreshCw } from 'lucide-react';
import { AiChatWorkspace } from './components/ai/AiChatWorkspace';
import { LockedNoteGate } from './components/editor/LockedNoteGate';
import { NoteStudioEditor } from './components/editor/NoteStudioEditor';
import { FolderPhotoGallery } from './components/gallery/FolderPhotoGallery';
import {
  BackupRestoreModal,
  type SettingsTab,
} from './components/modals/BackupRestoreModal';
import { ConfirmActionModal } from './components/modals/ConfirmActionModal';
import { DocumentPreviewModal } from './components/modals/DocumentPreviewModal';
import { FolderEditorModal } from './components/modals/FolderEditorModal';
import { ImageLightboxModal } from './components/modals/ImageLightboxModal';
import { IosInstallModal } from './components/modals/IosInstallModal';
import { LockNoteModal } from './components/modals/LockNoteModal';
import { NoteCollectionPane } from './components/notes/NoteCollectionPane';
import { PwaUpdateToast } from './components/pwa/PwaUpdateToast';
import {
  AppSidebar,
  type SidebarTagItem,
} from './components/shell/AppSidebar';
import { ToastViewport } from './components/ui/ToastViewport';
import { ToastProvider, useToast } from './context/ToastContext';
import {
  addFileAttachmentToNote,
  addImageToNote,
  db,
  deleteFolderSafely,
  deleteNoteWithAttachments,
  emptyTrash,
  removeCoverImageFromNote,
  removeFileAttachmentFromNote,
  removeImageFromNote,
  restoreNoteFromTrash,
  softDeleteNote,
} from './db/notebookDb';
import { ensureSeedData } from './db/seedData';
import { useAiSettings } from './hooks/useAiSettings';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePwaInstall } from './hooks/usePwaInstall';
import { useSecurityPreferences } from './hooks/useSecurityPreferences';
import { useThemePreferences } from './hooks/useThemePreferences';
import { exportNoteToDocx, exportNoteToPdf } from './services/exportService';
import { compressImageFile } from './services/imagePipeline';
import {
  clearAllMemoryAttachments,
  clearMemoryAttachmentsForNote,
  removeMemoryAttachment,
  upsertMemoryAttachment,
} from './services/memoryAttachmentStore';
import {
  encryptAndLockNote,
  permanentlyRemoveNoteLock,
  saveUnlockedNoteEncrypted,
  unlockNoteInMemory,
} from './services/noteCryptoService';
import {
  TAG_FILTER_PREFIX,
  type ActiveFolderFilter,
  type AiChatMessage,
  type Attachment,
  type Folder,
  type FolderTab,
  type LightboxImageItem,
  type Note,
  type NoteTemplate,
  type UnlockedNoteSession,
  type ViewMode,
} from './types/notebook';
import { aiOutputToSafeTiptapHtml } from './utils/ai';

function AtelierNotebookApp() {
  const { mode, accent, toggleMode, setAccent } = useThemePreferences();
  const { autoLockOnSwitch, setAutoLockOnSwitch } = useSecurityPreferences();
  const { apiKey, model, hasApiKey, saveAiSettings, clearApiKey } =
    useAiSettings();
  const isOnline = useOnlineStatus();
  const { canInstallNative, showIosGuide, triggerNativeInstall } =
    usePwaInstall();
  const { showToast } = useToast();

  // Trạng thái khởi tạo IndexedDB lần đầu
  const [initializing, setInitializing] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);

  // Điều hướng 3 cột & Mobile
  const [activeFilter, setActiveFilter] = useState<ActiveFolderFilter>('all');
  const [activeTab, setActiveTab] = useState<FolderTab>('notes');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [mobileShowEditor, setMobileShowEditor] = useState(false);
  // Lịch sử trò chuyện với Trợ lý AI trong phiên làm việc (giữ trên RAM, không lưu vào localStorage)
  const [aiChatMessages, setAiChatMessages] = useState<AiChatMessage[]>([]);

  // Phiên mở khóa tạm trên RAM (TUYỆT ĐỐI không lưu mật khẩu hay bản rõ vào localStorage/IndexedDB)
  const [unlockedSessions, setUnlockedSessions] = useState<
    Record<string, UnlockedNoteSession>
  >({});
  const unlockedSessionsRef = useRef(unlockedSessions);
  unlockedSessionsRef.current = unlockedSessions;

  const [sessionPassword, setSessionPassword] = useState<string | null>(null);
  const [noteToLock, setNoteToLock] = useState<Note | null>(null);
  const [noteIdToUnlockPermanently, setNoteIdToUnlockPermanently] = useState<
    string | null
  >(null);

  // Modals & Overlays
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<Folder | null>(null);
  const [folderToDelete, setFolderToDelete] = useState<Folder | null>(null);
  const [noteToPermanentDelete, setNoteToPermanentDelete] =
    useState<Note | null>(null);
  const [emptyTrashConfirmOpen, setEmptyTrashConfirmOpen] = useState(false);
  const [lightboxItems, setLightboxItems] = useState<LightboxImageItem[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [previewAttachment, setPreviewAttachment] = useState<Attachment | null>(
    null
  );
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] =
    useState<SettingsTab>('backup');
  const [iosInstallOpen, setIosInstallOpen] = useState(false);

  useEffect(() => {
    let active = true;
    ensureSeedData()
      .then(() => {
        if (active) setInitializing(false);
      })
      .catch((err) => {
        console.error('Lỗi khởi tạo SoTayCaNhanDB:', err);
        if (active) {
          setInitError(
            'Không thể khởi tạo cơ sở dữ liệu IndexedDB cục bộ trên trình duyệt này.'
          );
          setInitializing(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // Tự động khóa lại ghi chú cũ khi chuyển sang ghi chú khác (nếu người dùng bật tùy chọn trong Cài đặt)
  const prevSelectedNoteIdRef = useRef<string | null>(null);
  useEffect(() => {
    const prevId = prevSelectedNoteIdRef.current;
    prevSelectedNoteIdRef.current = selectedNoteId;

    if (
      autoLockOnSwitch &&
      prevId &&
      prevId !== selectedNoteId &&
      unlockedSessionsRef.current[prevId]
    ) {
      clearMemoryAttachmentsForNote(prevId);
      setUnlockedSessions((prev) => {
        if (!prev[prevId]) return prev;
        const next = { ...prev };
        delete next[prevId];
        return next;
      });
    }
  }, [selectedNoteId, autoLockOnSwitch]);

  // Truy vấn thời gian thực từ IndexedDB
  const folders = useLiveQuery(
    () => db.folders.orderBy('createdAt').toArray(),
    []
  );
  const notes = useLiveQuery(
    () => db.notes.orderBy('updatedAt').reverse().toArray(),
    []
  );

  // Chỉ lấy metadata ảnh chưa khóa từ IndexedDB (ghi chú khóa không lưu ảnh bản rõ trong db.attachments)
  const imageMetaRecords = useLiveQuery(async () => {
    const records = await db.attachments
      .where('type')
      .equals('image')
      .reverse()
      .sortBy('createdAt');
    return records.map(({ id, noteId, name, createdAt }) => ({
      id,
      noteId,
      name,
      createdAt,
    }));
  }, []);

  // Tệp tài liệu (.pdf, .docx) của ghi chú chưa khóa đang mở
  const selectedDbNoteFiles = useLiveQuery(async () => {
    if (!selectedNoteId) return [] as Attachment[];
    return db.attachments
      .where('noteId')
      .equals(selectedNoteId)
      .filter((att) => att.type === 'file')
      .sortBy('createdAt');
  }, [selectedNoteId]);

  const foldersList = folders ?? [];
  const notesList = notes ?? [];
  const imageMetas = imageMetaRecords ?? [];

  const isTrashView = activeFilter === 'trash';
  const isAiChatView = activeFilter === 'ai-chat';
  const activeTagFilter = activeFilter.startsWith(TAG_FILTER_PREFIX)
    ? activeFilter.slice(TAG_FILTER_PREFIX.length)
    : null;

  // Tách ghi chú đang hoạt động & ghi chú nằm trong Thùng rác
  const { activeNotes, trashedNotes, lockedNotesCount } = useMemo(() => {
    const activeArr: Note[] = [];
    const trashedArr: Note[] = [];
    let lockedCount = 0;
    for (const note of notesList) {
      if (note.isLocked) lockedCount += 1;
      if (typeof note.deletedAt === 'number') {
        trashedArr.push(note);
      } else {
        activeArr.push(note);
      }
    }
    return {
      activeNotes: activeArr,
      trashedNotes: trashedArr,
      lockedNotesCount: lockedCount,
    };
  }, [notesList]);

  const foldersMap = useMemo(() => {
    const map: Record<string, Folder> = {};
    for (const f of foldersList) map[f.id] = f;
    return map;
  }, [foldersList]);

  const notesMap = useMemo(() => {
    const map: Record<string, Note> = {};
    for (const n of notesList) map[n.id] = n;
    return map;
  }, [notesList]);

  // Đếm ghi chú ghim, ghi chú theo thư mục & tổng hợp danh sách Thẻ (Tags)
  const { pinnedCount, folderNoteCounts, tagItems, allExistingTags } =
    useMemo(() => {
      let pinned = 0;
      const counts: Record<string, number> = {};
      const tagMap = new Map<string, number>();

      for (const note of activeNotes) {
        if (note.isPinned) pinned += 1;
        if (note.folderId) {
          counts[note.folderId] = (counts[note.folderId] ?? 0) + 1;
        }
        const tags = Array.isArray(note.tags) ? note.tags : [];
        for (const rawTag of tags) {
          const clean = rawTag.trim();
          if (!clean) continue;
          tagMap.set(clean, (tagMap.get(clean) ?? 0) + 1);
        }
      }

      const sortedTags: SidebarTagItem[] = Array.from(tagMap.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => {
          if (b.count !== a.count) return b.count - a.count;
          return a.name.localeCompare(b.name, 'vi');
        });

      return {
        pinnedCount: pinned,
        folderNoteCounts: counts,
        tagItems: sortedTags,
        allExistingTags: sortedTags.map((t) => t.name),
      };
    }, [activeNotes]);

  // Ghi chú trong phạm vi bộ lọc đang chọn
  const scopedNotes = useMemo(() => {
    if (isAiChatView) {
      return [];
    }
    if (isTrashView) {
      return trashedNotes;
    }
    if (activeTagFilter) {
      return activeNotes.filter((note) =>
        (note.tags ?? []).some(
          (t) => t.toLowerCase() === activeTagFilter.toLowerCase()
        )
      );
    }
    return activeNotes.filter((note) => {
      if (activeFilter === 'pinned') return note.isPinned;
      if (activeFilter !== 'all') return note.folderId === activeFilter;
      return true;
    });
  }, [
    activeNotes,
    trashedNotes,
    activeFilter,
    isAiChatView,
    isTrashView,
    activeTagFilter,
  ]);

  // Ảnh tổng hợp của toàn bộ thư mục/thẻ đang xem (ghi chú khóa không xuất hiện trong thư viện ảnh công khai)
  const folderGalleryItems = useMemo<LightboxImageItem[]>(() => {
    if (isTrashView) return [];
    const allowedNoteIds = new Set(
      scopedNotes.filter((n) => !n.isLocked).map((n) => n.id)
    );
    return imageMetas
      .filter((meta) => allowedNoteIds.has(meta.noteId))
      .map((meta) => ({
        attachmentId: meta.id,
        name: meta.name,
        noteId: meta.noteId,
        noteTitle: notesMap[meta.noteId]?.title || 'Ghi chú chưa có tiêu đề',
        createdAt: meta.createdAt,
      }));
  }, [isTrashView, scopedNotes, imageMetas, notesMap]);

  // Tìm kiếm nhanh theo tiêu đề, nội dung (bỏ qua nội dung ghi chú khóa) hoặc thẻ (#tag)
  const visibleNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^#/, '');
    return scopedNotes
      .filter((note) => {
        if (!q) return true;
        const tagMatch = (note.tags ?? []).some((t) =>
          t.toLowerCase().includes(q)
        );
        const bodyMatch = note.isLocked
          ? false
          : note.contentText.toLowerCase().includes(q);
        return note.title.toLowerCase().includes(q) || bodyMatch || tagMatch;
      })
      .sort((a, b) => {
        if (isTrashView) {
          return (b.deletedAt ?? 0) - (a.deletedAt ?? 0);
        }
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [scopedNotes, searchQuery, isTrashView]);

  // Tự động đồng bộ ghi chú đang chọn theo danh sách hiện tại
  useEffect(() => {
    if (initializing || isAiChatView) return;
    if (selectedNoteId && visibleNotes.some((n) => n.id === selectedNoteId)) {
      return;
    }
    setSelectedNoteId(visibleNotes[0]?.id ?? null);
  }, [initializing, isAiChatView, visibleNotes, selectedNoteId]);

  const rawSelectedNote = useMemo(
    () => notesList.find((n) => n.id === selectedNoteId) ?? null,
    [notesList, selectedNoteId]
  );

  const selectedUnlockedSession = rawSelectedNote
    ? unlockedSessions[rawSelectedNote.id] ?? null
    : null;

  const isSelectedNoteLockedGate = Boolean(
    rawSelectedNote?.isLocked && !selectedUnlockedSession
  );

  // Khi ghi chú đang khóa đã được giải mã trên RAM, ghép nội dung RAM vào object truyền cho Editor
  const effectiveSelectedNote = useMemo<Note | null>(() => {
    if (!rawSelectedNote) return null;
    if (!rawSelectedNote.isLocked) return rawSelectedNote;
    if (!selectedUnlockedSession) return rawSelectedNote;
    return {
      ...rawSelectedNote,
      contentHtml: selectedUnlockedSession.contentHtml,
      contentText: selectedUnlockedSession.contentText,
      imageIds: selectedUnlockedSession.imageIds,
      attachmentIds: selectedUnlockedSession.attachmentIds,
      coverImageId: selectedUnlockedSession.coverImageId,
    };
  }, [rawSelectedNote, selectedUnlockedSession]);

  const fileAttachments = useMemo<Attachment[]>(() => {
    if (rawSelectedNote?.isLocked) {
      return (selectedUnlockedSession?.attachments ?? []).filter(
        (att) => att.type === 'file'
      );
    }
    return selectedDbNoteFiles ?? [];
  }, [rawSelectedNote?.isLocked, selectedUnlockedSession, selectedDbNoteFiles]);

  const activeHeader = useMemo(() => {
    if (activeFilter === 'all') {
      return { title: 'Tất cả ghi chú', icon: '📚' };
    }
    if (activeFilter === 'pinned') {
      return { title: 'Yêu thích (Ghim)', icon: '📌' };
    }
    if (activeFilter === 'trash') {
      return { title: 'Thùng rác', icon: '🗑️' };
    }
    if (activeTagFilter) {
      return { title: `#${activeTagFilter}`, icon: '🏷️' };
    }
    const folder = foldersMap[activeFilter];
    return {
      title: folder?.name ?? 'Thư mục',
      icon: folder?.icon ?? '📁',
    };
  }, [activeFilter, activeTagFilter, foldersMap]);

  // --- Hành động Bảo mật: Khóa / Mở khóa / Khóa ngay / Gỡ khóa ---
  const handleLockNoteWithPassword = async (note: Note, password: string) => {
    await encryptAndLockNote(note.id, password);
    setSessionPassword(password);
    setUnlockedSessions((prev) => {
      if (!prev[note.id]) return prev;
      const next = { ...prev };
      delete next[note.id];
      return next;
    });
    showToast(
      `Đã khóa & mã hóa an toàn ghi chú "${note.title.trim() || 'Ghi chú chưa có tiêu đề'}"`,
      'success'
    );
  };

  const handleUnlockNote = async (note: Note, password: string) => {
    const session = await unlockNoteInMemory(note, password);
    setSessionPassword(password);
    setUnlockedSessions((prev) => ({
      ...prev,
      [note.id]: session,
    }));
    showToast('Đã giải mã ghi chú cho phiên làm việc hiện tại', 'success');
  };

  const handleLockNow = (noteId: string) => {
    clearMemoryAttachmentsForNote(noteId);
    setUnlockedSessions((prev) => {
      if (!prev[noteId]) return prev;
      const next = { ...prev };
      delete next[noteId];
      return next;
    });
    showToast('Đã khóa lại ghi chú', 'info');
  };

  const handleLockAllUnlocked = () => {
    clearAllMemoryAttachments();
    setUnlockedSessions({});
    setSessionPassword(null);
    showToast('Đã khóa lại toàn bộ ghi chú đang mở', 'info');
  };

  const handleConfirmRemoveLockPermanently = async () => {
    if (!noteIdToUnlockPermanently) return;
    const targetId = noteIdToUnlockPermanently;
    setNoteIdToUnlockPermanently(null);

    const session = unlockedSessionsRef.current[targetId];
    if (!session) return;

    try {
      await permanentlyRemoveNoteLock(session);
      setUnlockedSessions((prev) => {
        const next = { ...prev };
        delete next[targetId];
        return next;
      });
      showToast('Đã gỡ khóa mã hóa khỏi ghi chú này', 'info');
    } catch (err) {
      console.error(err);
      showToast('Không thể gỡ khóa ghi chú.', 'error');
    }
  };

  const handlePasswordChanged = (newPassword: string) => {
    setSessionPassword(newPassword);
    setUnlockedSessions((prev) => {
      const next: Record<string, UnlockedNoteSession> = {};
      for (const [id, session] of Object.entries(prev)) {
        next[id] = { ...session, password: newPassword };
      }
      return next;
    });
  };

  // --- Hành động Thư mục ---
  const handleSaveFolder = async (data: {
    name: string;
    icon: string;
    color: string;
  }) => {
    const now = Date.now();
    try {
      if (editingFolder) {
        await db.folders.update(editingFolder.id, {
          name: data.name,
          icon: data.icon,
          color: data.color,
          updatedAt: now,
        });
        showToast(`Đã cập nhật thư mục "${data.name}"`, 'success');
      } else {
        const folder: Folder = {
          id: crypto.randomUUID(),
          name: data.name,
          icon: data.icon,
          color: data.color,
          createdAt: now,
          updatedAt: now,
        };
        await db.folders.add(folder);
        setActiveFilter(folder.id);
        showToast(`Đã tạo thư mục "${data.name}"`, 'success');
      }
    } catch (err) {
      console.error(err);
      showToast('Không thể lưu thư mục. Vui lòng thử lại.', 'error');
      throw err;
    }
  };

  const handleConfirmDeleteFolder = async () => {
    if (!folderToDelete) return;
    const target = folderToDelete;
    setFolderToDelete(null);
    try {
      await deleteFolderSafely(target.id);
      if (activeFilter === target.id) {
        setActiveFilter('all');
      }
      showToast(
        `Đã xóa thư mục "${target.name}". Toàn bộ ghi chú bên trong vẫn còn ở Tất cả ghi chú.`,
        'info'
      );
    } catch (err) {
      console.error(err);
      showToast('Có lỗi khi xóa thư mục.', 'error');
    }
  };

  // --- Hành động Ghi chú & Mẫu ghi chú ---
  const createNoteRecord = async (template?: NoteTemplate) => {
    const now = Date.now();
    const isCustomFolder =
      activeFilter !== 'all' &&
      activeFilter !== 'pinned' &&
      activeFilter !== 'ai-chat' &&
      activeFilter !== 'trash' &&
      !activeFilter.startsWith(TAG_FILTER_PREFIX);

    const folderId = isCustomFolder ? activeFilter : null;
    const initialTags = Array.from(
      new Set([
        ...(template?.defaultTags ?? []),
        ...(activeTagFilter ? [activeTagFilter] : []),
      ])
    );

    const note: Note = {
      id: crypto.randomUUID(),
      folderId,
      title: template?.defaultTitle ?? '',
      contentHtml: template?.contentHtml ?? '',
      contentText: template?.contentText ?? '',
      imageIds: [],
      attachmentIds: [],
      coverImageId: null,
      paperStyle: template?.paperStyle ?? 'plain',
      isPinned: activeFilter === 'pinned',
      tags: initialTags,
      deletedAt: null,
      isLocked: false,
      createdAt: now,
      updatedAt: now,
    };

    try {
      await db.notes.add(note);
      if (isTrashView || isAiChatView) {
        setActiveFilter('all');
      }
      setActiveTab('notes');
      setSelectedNoteId(note.id);
      setMobileShowEditor(true);
      showToast(
        template
          ? `Đã tạo ghi chú từ mẫu "${template.name}"`
          : 'Đã tạo trang ghi chú mới',
        'success'
      );
    } catch (err) {
      console.error(err);
      showToast('Không thể tạo ghi chú mới.', 'error');
    }
  };

  // Lưu một phản hồi từ Trò chuyện với AI thành ghi chú mới hoàn chỉnh
  const handleSaveAiReplyAsNote = async (
    title: string,
    rawMarkdown: string
  ) => {
    const now = Date.now();
    const safeHtml = aiOutputToSafeTiptapHtml(rawMarkdown);
    const doc = new DOMParser().parseFromString(safeHtml, 'text/html');
    const plainText = (doc.body.textContent ?? rawMarkdown).trim();

    const note: Note = {
      id: crypto.randomUUID(),
      folderId: null,
      title: title.trim() || 'Ghi chú từ Trợ lý AI',
      contentHtml: safeHtml,
      contentText: plainText,
      imageIds: [],
      attachmentIds: [],
      coverImageId: null,
      paperStyle: 'plain',
      isPinned: false,
      tags: ['trợ-lý-ai'],
      deletedAt: null,
      isLocked: false,
      createdAt: now,
      updatedAt: now,
    };

    try {
      await db.notes.add(note);
      setActiveFilter('all');
      setActiveTab('notes');
      setSelectedNoteId(note.id);
      setMobileShowEditor(true);
      showToast('Đã lưu phản hồi AI thành ghi chú mới!', 'success');
    } catch (err) {
      console.error(err);
      showToast('Không thể lưu phản hồi thành ghi chú.', 'error');
    }
  };

  const handleUpdateNote = async (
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
  ) => {
    try {
      const unlocked = unlockedSessionsRef.current[noteId];
      if (unlocked) {
        // Ghi chú đang khóa nhưng đã mở trên RAM: mã hóa lại phần nội dung và lưu bản mã vào IndexedDB
        const nextSession: UnlockedNoteSession = {
          ...unlocked,
          contentHtml:
            typeof changes.contentHtml === 'string'
              ? changes.contentHtml
              : unlocked.contentHtml,
          contentText:
            typeof changes.contentText === 'string'
              ? changes.contentText
              : unlocked.contentText,
        };

        setUnlockedSessions((prev) => ({
          ...prev,
          [noteId]: nextSession,
        }));

        const metaChanges: Partial<
          Pick<Note, 'title' | 'folderId' | 'isPinned' | 'paperStyle' | 'tags'>
        > = {};
        if (typeof changes.title === 'string') metaChanges.title = changes.title;
        if (changes.folderId !== undefined)
          metaChanges.folderId = changes.folderId;
        if (typeof changes.isPinned === 'boolean')
          metaChanges.isPinned = changes.isPinned;
        if (changes.paperStyle !== undefined)
          metaChanges.paperStyle = changes.paperStyle;
        if (changes.tags !== undefined) metaChanges.tags = changes.tags;

        if (
          typeof changes.contentHtml === 'string' ||
          typeof changes.contentText === 'string'
        ) {
          await saveUnlockedNoteEncrypted(nextSession, metaChanges);
        } else {
          await db.notes.update(noteId, {
            ...metaChanges,
            updatedAt: Date.now(),
          });
        }
      } else {
        const existing = await db.notes.get(noteId);
        if (existing?.isLocked) {
          // Bảo vệ tuyệt đối: không bao giờ ghi bản rõ vào ghi chú đang bị khóa
          return;
        }
        await db.notes.update(noteId, {
          ...changes,
          updatedAt: Date.now(),
        });
      }

      if (typeof changes.isPinned === 'boolean') {
        showToast(
          changes.isPinned ? 'Đã ghim vào Yêu thích' : 'Đã bỏ ghim ghi chú',
          'info'
        );
      }
    } catch (err) {
      console.error(err);
      showToast('Không thể lưu thay đổi ghi chú.', 'error');
    }
  };

  // --- Thùng rác: Xóa mềm / Khôi phục / Xóa vĩnh viễn / Dọn sạch ---
  const handleMoveToTrash = async (note: Note) => {
    try {
      clearMemoryAttachmentsForNote(note.id);
      setUnlockedSessions((prev) => {
        if (!prev[note.id]) return prev;
        const next = { ...prev };
        delete next[note.id];
        return next;
      });
      await softDeleteNote(note.id);
      if (selectedNoteId === note.id) {
        setSelectedNoteId(null);
        setMobileShowEditor(false);
      }
      showToast('Đã chuyển ghi chú vào Thùng rác', 'info');
    } catch (err) {
      console.error(err);
      showToast('Không thể chuyển ghi chú vào Thùng rác.', 'error');
    }
  };

  const handleRestoreNote = async (note: Note) => {
    try {
      await restoreNoteFromTrash(note.id);
      showToast(
        `Đã khôi phục "${note.title.trim() || 'Ghi chú chưa có tiêu đề'}"`,
        'success'
      );
    } catch (err) {
      console.error(err);
      showToast('Không thể khôi phục ghi chú.', 'error');
    }
  };

  const handleConfirmPermanentDeleteNote = async () => {
    if (!noteToPermanentDelete) return;
    const target = noteToPermanentDelete;
    setNoteToPermanentDelete(null);
    try {
      clearMemoryAttachmentsForNote(target.id);
      setUnlockedSessions((prev) => {
        if (!prev[target.id]) return prev;
        const next = { ...prev };
        delete next[target.id];
        return next;
      });
      await deleteNoteWithAttachments(target.id);
      if (selectedNoteId === target.id) {
        setSelectedNoteId(null);
        setMobileShowEditor(false);
      }
      showToast('Đã xóa vĩnh viễn ghi chú khỏi thiết bị', 'info');
    } catch (err) {
      console.error(err);
      showToast('Không thể xóa vĩnh viễn ghi chú.', 'error');
    }
  };

  const handleConfirmEmptyTrash = async () => {
    setEmptyTrashConfirmOpen(false);
    try {
      const removedCount = await emptyTrash();
      setSelectedNoteId(null);
      setMobileShowEditor(false);
      showToast(
        removedCount > 0
          ? `Đã dọn sạch ${removedCount} ghi chú trong Thùng rác`
          : 'Thùng rác hiện đã trống',
        'info'
      );
    } catch (err) {
      console.error(err);
      showToast('Không thể dọn sạch Thùng rác.', 'error');
    }
  };

  // --- Hình ảnh & Tài liệu (hỗ trợ đồng bộ cả ghi chú thường lẫn ghi chú khóa đang mở trên RAM) ---
  const handleUploadImages = async (
    noteId: string,
    files: File[],
    options?: { asCover?: boolean }
  ): Promise<Attachment[]> => {
    const uploaded: Attachment[] = [];
    try {
      const unlocked = unlockedSessionsRef.current[noteId];

      if (unlocked) {
        let workingSession: UnlockedNoteSession = {
          ...unlocked,
          imageIds: [...unlocked.imageIds],
          attachments: [...unlocked.attachments],
        };

        for (const file of files) {
          if (!file.type.startsWith('image/')) continue;
          const compressed = await compressImageFile(file);
          const att: Attachment = {
            id: crypto.randomUUID(),
            noteId,
            type: 'image',
            name: compressed.name,
            mimeType: compressed.mimeType,
            size: compressed.size,
            data: compressed.blob,
            createdAt: Date.now(),
          };
          upsertMemoryAttachment(att);
          workingSession.attachments.push(att);
          workingSession.imageIds.push(att.id);
          workingSession.coverImageId = options?.asCover
            ? att.id
            : workingSession.coverImageId ?? att.id;
          uploaded.push(att);
        }

        if (uploaded.length > 0) {
          setUnlockedSessions((prev) => ({
            ...prev,
            [noteId]: workingSession,
          }));
          await saveUnlockedNoteEncrypted(workingSession);
        }
      } else {
        for (const file of files) {
          if (!file.type.startsWith('image/')) continue;
          const att = await addImageToNote(noteId, file, options);
          uploaded.push(att);
        }
      }

      if (uploaded.length > 0) {
        showToast(
          options?.asCover
            ? 'Đã cập nhật ảnh bìa ghi chú'
            : `Đã nén và lưu ${uploaded.length} hình ảnh`,
          'success'
        );
      } else {
        showToast('Vui lòng chọn tệp hình ảnh hợp lệ.', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Không thể lưu hình ảnh vào IndexedDB.', 'error');
    }
    return uploaded;
  };

  const handleRemoveImage = async (noteId: string, attachmentId: string) => {
    try {
      const unlocked = unlockedSessionsRef.current[noteId];
      if (unlocked) {
        removeMemoryAttachment(attachmentId);
        const nextImageIds = unlocked.imageIds.filter(
          (id) => id !== attachmentId
        );
        const nextSession: UnlockedNoteSession = {
          ...unlocked,
          imageIds: nextImageIds,
          coverImageId:
            unlocked.coverImageId === attachmentId
              ? nextImageIds[0] ?? null
              : unlocked.coverImageId,
          attachments: unlocked.attachments.filter((a) => a.id !== attachmentId),
        };
        setUnlockedSessions((prev) => ({ ...prev, [noteId]: nextSession }));
        await saveUnlockedNoteEncrypted(nextSession);
      } else {
        await removeImageFromNote(noteId, attachmentId);
      }
      showToast('Đã xóa hình ảnh khỏi ghi chú', 'info');
    } catch (err) {
      console.error(err);
      showToast('Không thể xóa hình ảnh.', 'error');
    }
  };

  const handleRemoveCoverImage = async (noteId: string) => {
    try {
      const unlocked = unlockedSessionsRef.current[noteId];
      if (unlocked && unlocked.coverImageId) {
        const coverId = unlocked.coverImageId;
        const usedInBody = unlocked.contentHtml.includes(coverId);
        if (!usedInBody) {
          removeMemoryAttachment(coverId);
        }
        const nextSession: UnlockedNoteSession = {
          ...unlocked,
          coverImageId: null,
          imageIds: usedInBody
            ? unlocked.imageIds
            : unlocked.imageIds.filter((id) => id !== coverId),
          attachments: usedInBody
            ? unlocked.attachments
            : unlocked.attachments.filter((a) => a.id !== coverId),
        };
        setUnlockedSessions((prev) => ({ ...prev, [noteId]: nextSession }));
        await saveUnlockedNoteEncrypted(nextSession);
      } else {
        await removeCoverImageFromNote(noteId);
      }
      showToast('Đã gỡ ảnh bìa trang', 'info');
    } catch (err) {
      console.error(err);
      showToast('Không thể gỡ ảnh bìa.', 'error');
    }
  };

  const handleUploadFiles = async (noteId: string, files: File[]) => {
    let count = 0;
    let errorMsg = '';
    const unlocked = unlockedSessionsRef.current[noteId];

    if (unlocked) {
      const workingSession: UnlockedNoteSession = {
        ...unlocked,
        attachmentIds: [...unlocked.attachmentIds],
        attachments: [...unlocked.attachments],
      };

      for (const file of files) {
        const lower = file.name.toLowerCase();
        const isPdf = lower.endsWith('.pdf') || file.type === 'application/pdf';
        const isDocx =
          lower.endsWith('.docx') ||
          file.type ===
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
        if (!isPdf && !isDocx) {
          errorMsg = 'Chỉ hỗ trợ đính kèm tài liệu định dạng .pdf hoặc .docx.';
          continue;
        }
        const att: Attachment = {
          id: crypto.randomUUID(),
          noteId,
          type: 'file',
          name: file.name,
          mimeType: isPdf
            ? 'application/pdf'
            : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          size: file.size,
          data: file,
          createdAt: Date.now(),
        };
        upsertMemoryAttachment(att);
        workingSession.attachments.push(att);
        workingSession.attachmentIds.push(att.id);
        count += 1;
      }

      if (count > 0) {
        setUnlockedSessions((prev) => ({ ...prev, [noteId]: workingSession }));
        await saveUnlockedNoteEncrypted(workingSession);
      }
    } else {
      for (const file of files) {
        try {
          await addFileAttachmentToNote(noteId, file);
          count += 1;
        } catch (err) {
          errorMsg =
            err instanceof Error
              ? err.message
              : 'Chỉ hỗ trợ đính kèm tệp .pdf và .docx.';
        }
      }
    }

    if (count > 0) {
      showToast(`Đã đính kèm ${count} tài liệu vào ghi chú`, 'success');
    }
    if (errorMsg) {
      showToast(errorMsg, 'error');
    }
  };

  const handleRemoveFile = async (noteId: string, attachmentId: string) => {
    try {
      const unlocked = unlockedSessionsRef.current[noteId];
      if (unlocked) {
        removeMemoryAttachment(attachmentId);
        const nextSession: UnlockedNoteSession = {
          ...unlocked,
          attachmentIds: unlocked.attachmentIds.filter(
            (id) => id !== attachmentId
          ),
          attachments: unlocked.attachments.filter((a) => a.id !== attachmentId),
        };
        setUnlockedSessions((prev) => ({ ...prev, [noteId]: nextSession }));
        await saveUnlockedNoteEncrypted(nextSession);
      } else {
        await removeFileAttachmentFromNote(noteId, attachmentId);
      }
      showToast('Đã xóa tệp đính kèm', 'info');
    } catch (err) {
      console.error(err);
      showToast('Không thể xóa tệp đính kèm.', 'error');
    }
  };

  const handleExportPdf = async (note: Note) => {
    try {
      await exportNoteToPdf(note);
      showToast('Đã xuất ghi chú sang PDF thành công!', 'success');
    } catch (err) {
      console.error(err);
      showToast('Không thể xuất PDF. Vui lòng thử lại.', 'error');
    }
  };

  const handleExportDocx = async (note: Note) => {
    try {
      await exportNoteToDocx(note);
      showToast('Đã xuất ghi chú sang Word (.docx) thành công!', 'success');
    } catch (err) {
      console.error(err);
      showToast('Không thể xuất Word (.docx). Vui lòng thử lại.', 'error');
    }
  };

  const handleOpenNoteLightbox = (attachmentId: string, caption?: string) => {
    if (!effectiveSelectedNote) return;
    const unlocked = unlockedSessionsRef.current[effectiveSelectedNote.id];

    const noteImages: LightboxImageItem[] = unlocked
      ? unlocked.attachments
          .filter((a) => a.type === 'image')
          .map((img) => ({
            attachmentId: img.id,
            name: img.name,
            noteId: effectiveSelectedNote.id,
            noteTitle:
              effectiveSelectedNote.title || 'Ghi chú chưa có tiêu đề',
            caption: img.id === attachmentId ? caption : undefined,
            createdAt: img.createdAt,
          }))
      : imageMetas
          .filter((img) => img.noteId === effectiveSelectedNote.id)
          .map((img) => ({
            attachmentId: img.id,
            name: img.name,
            noteId: effectiveSelectedNote.id,
            noteTitle:
              effectiveSelectedNote.title || 'Ghi chú chưa có tiêu đề',
            caption: img.id === attachmentId ? caption : undefined,
            createdAt: img.createdAt,
          }));

    const foundIdx = noteImages.findIndex(
      (item) => item.attachmentId === attachmentId
    );
    if (foundIdx >= 0) {
      setLightboxItems(noteImages);
      setLightboxIndex(foundIdx);
    } else {
      setLightboxItems([
        {
          attachmentId,
          name: 'hinh-anh',
          noteId: effectiveSelectedNote.id,
          noteTitle: effectiveSelectedNote.title || 'Ghi chú chưa có tiêu đề',
          caption,
          createdAt: Date.now(),
        },
      ]);
      setLightboxIndex(0);
    }
  };

  if (initializing || folders === undefined || notes === undefined) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-[#f4f1ea] p-6 text-center dark:bg-[#0d0d11]">
        <Loader2 className="h-9 w-9 animate-spin text-accent-600" />
        <p className="mt-4 text-sm font-semibold text-stone-600 dark:text-zinc-300">
          Đang mở không gian Sổ Tay Cá Nhân...
        </p>
      </div>
    );
  }

  if (initError) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-[#f4f1ea] p-6 text-center dark:bg-[#0d0d11]">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
          <AlertCircle className="h-8 w-8" />
        </div>
        <h2 className="mt-4 text-lg font-extrabold text-stone-900 dark:text-zinc-50">
          Không thể mở bộ nhớ IndexedDB
        </h2>
        <p className="mt-2 max-w-md text-sm text-stone-600 dark:text-zinc-400">
          {initError}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="t-press mt-5 flex min-h-[44px] items-center gap-2 rounded-2xl bg-accent-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-accent-700"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Thử tải lại</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full overflow-hidden bg-[#f4f1ea] text-stone-900 dark:bg-[#0d0d11] dark:text-zinc-100">
      {/* Cột 1: Thanh thư mục, Thùng rác & Danh sách Thẻ (Tags) */}
      <AppSidebar
        folders={foldersList}
        tags={tagItems}
        activeFilter={activeFilter}
        totalNotesCount={activeNotes.length}
        pinnedNotesCount={pinnedCount}
        aiChatCount={aiChatMessages.length}
        trashedNotesCount={trashedNotes.length}
        isOnline={isOnline}
        folderNoteCounts={folderNoteCounts}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileDrawerOpen}
        themeMode={mode}
        accentColor={accent}
        canInstallApp={canInstallNative || showIosGuide}
        onSelectFilter={(filter) => {
          setActiveFilter(filter);
          if (filter === 'trash' || filter === 'ai-chat') {
            setActiveTab('notes');
          }
          setMobileShowEditor(false);
        }}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        onCloseMobile={() => setMobileDrawerOpen(false)}
        onCreateFolder={() => {
          setEditingFolder(null);
          setFolderModalOpen(true);
        }}
        onEditFolder={(folder) => {
          setEditingFolder(folder);
          setFolderModalOpen(true);
        }}
        onDeleteFolder={(folder) => setFolderToDelete(folder)}
        onToggleThemeMode={() => {
          toggleMode();
          showToast(
            mode === 'dark'
              ? 'Đã chuyển sang giao diện Sáng'
              : 'Đã chuyển sang giao diện Tối',
            'info'
          );
        }}
        onSelectAccent={(nextAccent) => {
          setAccent(nextAccent);
          showToast('Đã đổi tông màu nhấn', 'success');
        }}
        onOpenBackupRestore={() => {
          setSettingsInitialTab('backup');
          setBackupModalOpen(true);
        }}
        onInstallApp={async () => {
          if (canInstallNative) {
            const outcome = await triggerNativeInstall();
            if (outcome === 'accepted') {
              showToast('Đã cài đặt Sổ Tay Cá Nhân thành công!', 'success');
            }
          } else if (showIosGuide) {
            setIosInstallOpen(true);
          }
        }}
      />

      {/* Khu vực nội dung chính: Trò chuyện với AI HOẶC Cột 2 + Cột 3 */}
      {isAiChatView ? (
        <AiChatWorkspace
          messages={aiChatMessages}
          isOnline={isOnline}
          apiKey={apiKey}
          model={model}
          hasApiKey={hasApiKey}
          availableNotes={activeNotes}
          onAppendMessage={(msg) =>
            setAiChatMessages((prev) => [...prev, msg])
          }
          onClearMessages={() => setAiChatMessages([])}
          onSaveReplyAsNote={handleSaveAiReplyAsNote}
          onOpenAiSettings={() => {
            setSettingsInitialTab('ai');
            setBackupModalOpen(true);
          }}
          onOpenMobileMenu={() => setMobileDrawerOpen(true)}
        />
      ) : (
        <>
          {/* Cột 2: Danh sách ghi chú, Mẫu ghi chú & Thùng rác */}
          <div
            className={`h-full w-full shrink-0 md:block md:w-[300px] lg:w-[310px] 2xl:w-[356px] ${
              mobileShowEditor || (!isTrashView && activeTab === 'gallery')
                ? 'hidden'
                : 'block'
            }`}
          >
            <NoteCollectionPane
              headerTitle={activeHeader.title}
              headerIcon={activeHeader.icon}
              notes={visibleNotes}
              foldersMap={foldersMap}
              selectedNoteId={selectedNoteId}
              searchQuery={searchQuery}
              viewMode={viewMode}
              activeTab={activeTab}
              galleryCount={folderGalleryItems.length}
              isTrashView={isTrashView}
              onTabChange={(tab) => {
                setActiveTab(tab);
                if (tab === 'gallery') setMobileShowEditor(false);
              }}
              onSearchChange={setSearchQuery}
              onViewModeChange={setViewMode}
              onSelectNote={(id) => {
                setSelectedNoteId(id);
                setMobileShowEditor(true);
              }}
              onCreateNote={() => void createNoteRecord()}
              onCreateNoteFromTemplate={(tpl) => void createNoteRecord(tpl)}
              onRestoreNote={(n) => void handleRestoreNote(n)}
              onPermanentDeleteNote={(n) => setNoteToPermanentDelete(n)}
              onEmptyTrash={() => setEmptyTrashConfirmOpen(true)}
              onOpenMobileMenu={() => setMobileDrawerOpen(true)}
            />
          </div>

          {/* Cột 3: Thư viện ảnh, Màn hình Mở khóa, HOẶC Trình soạn thảo Rich-Text */}
          {!isTrashView && activeTab === 'gallery' ? (
            <div className="flex h-full min-w-0 flex-1 flex-col">
              <div className="flex items-center justify-between border-b border-stone-200/80 bg-[#f9f7f2] px-4 py-3 dark:border-zinc-800 dark:bg-[#131319] md:hidden">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setMobileDrawerOpen(true)}
                    aria-label="Mở menu thư mục"
                    className="flex h-11 w-11 items-center justify-center rounded-2xl border border-stone-200 bg-white text-stone-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    <Menu className="h-5 w-5" />
                  </button>
                  <span className="text-sm font-extrabold">
                    {activeHeader.icon} {activeHeader.title}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('notes')}
                  className="t-press min-h-[42px] rounded-2xl bg-accent-600 px-3.5 py-2 text-xs font-bold text-white"
                >
                  Về Ghi chú
                </button>
              </div>

              <FolderPhotoGallery
                folderTitle={activeHeader.title}
                items={folderGalleryItems}
                onOpenLightbox={(index) => {
                  setLightboxItems(folderGalleryItems);
                  setLightboxIndex(index);
                }}
                onOpenNote={(noteId) => {
                  setSelectedNoteId(noteId);
                  setActiveTab('notes');
                  setMobileShowEditor(true);
                }}
              />
            </div>
          ) : (
            <div
              className={`h-full min-w-0 flex-1 md:block ${
                mobileShowEditor ? 'block' : 'hidden'
              }`}
            >
              {isSelectedNoteLockedGate && rawSelectedNote ? (
                <LockedNoteGate
                  note={rawSelectedNote}
                  isTrashed={typeof rawSelectedNote.deletedAt === 'number'}
                  onUnlock={handleUnlockNote}
                  onMoveToTrash={handleMoveToTrash}
                  onBackMobile={() => setMobileShowEditor(false)}
                />
              ) : (
                <NoteStudioEditor
                  note={effectiveSelectedNote}
                  folders={foldersList}
                  allExistingTags={allExistingTags}
                  fileAttachments={fileAttachments}
                  isOnline={isOnline}
                  aiApiKey={apiKey}
                  aiModel={model}
                  hasAiApiKey={hasApiKey}
                  onOpenAiSettings={() => {
                    setSettingsInitialTab('ai');
                    setBackupModalOpen(true);
                  }}
                  onUpdateNote={handleUpdateNote}
                  onMoveToTrash={handleMoveToTrash}
                  onRestoreNote={handleRestoreNote}
                  onPermanentDeleteNote={(n) => setNoteToPermanentDelete(n)}
                  onRequestLockNote={(n) => setNoteToLock(n)}
                  onLockNow={handleLockNow}
                  onRemoveLockPermanently={(id) =>
                    setNoteIdToUnlockPermanently(id)
                  }
                  onUploadImages={handleUploadImages}
                  onRemoveImage={handleRemoveImage}
                  onRemoveCoverImage={handleRemoveCoverImage}
                  onUploadFiles={handleUploadFiles}
                  onRemoveFile={handleRemoveFile}
                  onPreviewFile={(att) => setPreviewAttachment(att)}
                  onExportPdf={handleExportPdf}
                  onExportDocx={handleExportDocx}
                  onOpenLightbox={handleOpenNoteLightbox}
                  onCreateNote={() => void createNoteRecord()}
                  onBackMobile={() => setMobileShowEditor(false)}
                />
              )}
            </div>
          )}
        </>
      )}

      {/* Lightbox phóng to hình ảnh toàn màn hình */}
      <ImageLightboxModal
        items={lightboxItems}
        currentIndex={lightboxIndex}
        onChangeIndex={(idx) => setLightboxIndex(idx)}
        onOpenNote={(noteId) => {
          setSelectedNoteId(noteId);
          setActiveTab('notes');
          setMobileShowEditor(true);
        }}
        onClose={() => setLightboxIndex(null)}
      />

      {/* Xem trước tệp PDF & DOCX */}
      <DocumentPreviewModal
        attachment={previewAttachment}
        onClose={() => setPreviewAttachment(null)}
      />

      {/* Modal đặt / xác nhận mật khẩu khóa ghi chú */}
      <LockNoteModal
        open={Boolean(noteToLock)}
        noteTitle={noteToLock?.title ?? ''}
        hasExistingLockedNotes={lockedNotesCount > 0}
        hasSessionPassword={Boolean(sessionPassword)}
        onLockWithNewOrEnteredPassword={async (password) => {
          if (!noteToLock) return;
          await handleLockNoteWithPassword(noteToLock, password);
        }}
        onLockWithSessionPassword={async () => {
          if (!noteToLock || !sessionPassword) return;
          await handleLockNoteWithPassword(noteToLock, sessionPassword);
        }}
        onClose={() => setNoteToLock(null)}
      />

      {/* Xác nhận gỡ mã hóa vĩnh viễn khỏi ghi chú */}
      <ConfirmActionModal
        open={Boolean(noteIdToUnlockPermanently)}
        title="Gỡ khóa mã hóa cho ghi chú này?"
        description="Nội dung, hình ảnh và tệp đính kèm của ghi chú này sẽ được lưu lại ở dạng bình thường (không mã hóa) trong IndexedDB."
        confirmLabel="Gỡ khóa"
        danger={false}
        onConfirm={() => void handleConfirmRemoveLockPermanently()}
        onCancel={() => setNoteIdToUnlockPermanently(null)}
      />

      {/* Cài đặt, Bảo mật, Trợ lý AI & Sao lưu JSON */}
      <BackupRestoreModal
        open={backupModalOpen}
        initialTab={settingsInitialTab}
        isOnline={isOnline}
        lockedNotesCount={lockedNotesCount}
        unlockedNotesCount={Object.keys(unlockedSessions).length}
        autoLockOnSwitch={autoLockOnSwitch}
        aiApiKey={apiKey}
        aiModel={model}
        onChangeAutoLockOnSwitch={(enabled) => {
          setAutoLockOnSwitch(enabled);
          showToast(
            enabled
              ? 'Đã bật tự động khóa khi chuyển ghi chú'
              : 'Đã tắt tự động khóa khi chuyển ghi chú',
            'info'
          );
        }}
        onLockAllUnlocked={handleLockAllUnlocked}
        onPasswordChanged={handlePasswordChanged}
        onSaveAiSettings={saveAiSettings}
        onClearAiApiKey={clearApiKey}
        onClose={() => setBackupModalOpen(false)}
        onNotify={(msg, type) => {
          if (msg.includes('ghi đè')) {
            clearAllMemoryAttachments();
            setUnlockedSessions({});
            setSessionPassword(null);
          }
          showToast(msg, type);
        }}
      />

      {/* Tạo / Sửa thư mục */}
      <FolderEditorModal
        open={folderModalOpen}
        editingFolder={editingFolder}
        onClose={() => setFolderModalOpen(false)}
        onSubmit={handleSaveFolder}
      />

      {/* Xác nhận xóa thư mục an toàn */}
      <ConfirmActionModal
        open={Boolean(folderToDelete)}
        title={`Xóa thư mục "${folderToDelete?.name ?? ''}"?`}
        description="Thư mục sẽ bị gỡ bỏ, nhưng toàn bộ ghi chú bên trong vẫn được giữ nguyên an toàn trong mục Tất cả ghi chú."
        confirmLabel="Xóa thư mục"
        onConfirm={() => void handleConfirmDeleteFolder()}
        onCancel={() => setFolderToDelete(null)}
      />

      {/* Xác nhận xóa vĩnh viễn 1 ghi chú trong Thùng rác */}
      <ConfirmActionModal
        open={Boolean(noteToPermanentDelete)}
        title="Xóa vĩnh viễn ghi chú này?"
        description={`Ghi chú "${noteToPermanentDelete?.title.trim() || 'Chưa có tiêu đề'}" cùng toàn bộ hình ảnh và tệp đính kèm bên trong sẽ bị xóa vĩnh viễn và không thể khôi phục.`}
        confirmLabel="Xóa vĩnh viễn"
        onConfirm={() => void handleConfirmPermanentDeleteNote()}
        onCancel={() => setNoteToPermanentDelete(null)}
      />

      {/* Xác nhận Dọn sạch thùng rác */}
      <ConfirmActionModal
        open={emptyTrashConfirmOpen}
        title="Dọn sạch toàn bộ Thùng rác?"
        description={`Tất cả ${trashedNotes.length} ghi chú đang nằm trong Thùng rác cùng toàn bộ ảnh và tệp đính kèm của chúng sẽ bị xóa vĩnh viễn.`}
        confirmLabel="Dọn sạch thùng rác"
        onConfirm={() => void handleConfirmEmptyTrash()}
        onCancel={() => setEmptyTrashConfirmOpen(false)}
      />

      {/* Hướng dẫn 2 bước cài đặt PWA trên iOS Safari */}
      <IosInstallModal
        open={iosInstallOpen}
        onClose={() => setIosInstallOpen(false)}
      />

      {/* Thông báo cập nhật PWA & trạng thái sẵn sàng ngoại tuyến */}
      <PwaUpdateToast />

      {/* Hệ thống Toast thông báo */}
      <ToastViewport />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <AtelierNotebookApp />
      </ToastProvider>
    </MotionConfig>
  );
}
