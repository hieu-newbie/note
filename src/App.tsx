import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { AlertCircle, Loader2, Menu, RefreshCw } from 'lucide-react';
import { NoteStudioEditor } from './components/editor/NoteStudioEditor';
import { FolderPhotoGallery } from './components/gallery/FolderPhotoGallery';
import { BackupRestoreModal } from './components/modals/BackupRestoreModal';
import { ConfirmActionModal } from './components/modals/ConfirmActionModal';
import { DocumentPreviewModal } from './components/modals/DocumentPreviewModal';
import { FolderEditorModal } from './components/modals/FolderEditorModal';
import { ImageLightboxModal } from './components/modals/ImageLightboxModal';
import { IosInstallModal } from './components/modals/IosInstallModal';
import { NoteCollectionPane } from './components/notes/NoteCollectionPane';
import { PwaUpdateToast } from './components/pwa/PwaUpdateToast';
import { AppSidebar } from './components/shell/AppSidebar';
import { ToastViewport } from './components/ui/ToastViewport';
import { ToastProvider, useToast } from './context/ToastContext';
import {
  addFileAttachmentToNote,
  addImageToNote,
  db,
  deleteFolderSafely,
  deleteNoteWithAttachments,
  removeCoverImageFromNote,
  removeFileAttachmentFromNote,
  removeImageFromNote,
} from './db/notebookDb';
import { ensureSeedData } from './db/seedData';
import { usePwaInstall } from './hooks/usePwaInstall';
import { useThemePreferences } from './hooks/useThemePreferences';
import { exportNoteToDocx, exportNoteToPdf } from './services/exportService';
import type {
  ActiveFolderFilter,
  Attachment,
  Folder,
  FolderTab,
  LightboxImageItem,
  Note,
  ViewMode,
} from './types/notebook';

function AtelierNotebookApp() {
  const { mode, accent, toggleMode, setAccent } = useThemePreferences();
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

  // Modals & Overlays
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<Folder | null>(null);
  const [folderToDelete, setFolderToDelete] = useState<Folder | null>(null);
  const [noteToDelete, setNoteToDelete] = useState<Note | null>(null);
  const [lightboxItems, setLightboxItems] = useState<LightboxImageItem[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [previewAttachment, setPreviewAttachment] = useState<Attachment | null>(
    null
  );
  const [backupModalOpen, setBackupModalOpen] = useState(false);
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

  // Truy vấn thời gian thực từ IndexedDB
  const folders = useLiveQuery(
    () => db.folders.orderBy('createdAt').toArray(),
    []
  );
  const notes = useLiveQuery(
    () => db.notes.orderBy('updatedAt').reverse().toArray(),
    []
  );

  // Chỉ lấy metadata ảnh (không đưa Blob nhị phân vào state danh sách)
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

  // Tệp tài liệu (.pdf, .docx) của ghi chú đang mở
  const selectedNoteFiles = useLiveQuery(async () => {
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
  const fileAttachments = selectedNoteFiles ?? [];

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

  // Đếm ghi chú ghim và ghi chú theo từng thư mục
  const { pinnedCount, folderNoteCounts } = useMemo(() => {
    let pinned = 0;
    const counts: Record<string, number> = {};
    for (const note of notesList) {
      if (note.isPinned) pinned += 1;
      if (note.folderId) {
        counts[note.folderId] = (counts[note.folderId] ?? 0) + 1;
      }
    }
    return { pinnedCount: pinned, folderNoteCounts: counts };
  }, [notesList]);

  // Ghi chú trong phạm vi thư mục / bộ lọc đang chọn
  const scopedNotes = useMemo(() => {
    return notesList.filter((note) => {
      if (activeFilter === 'pinned') return note.isPinned;
      if (activeFilter !== 'all') return note.folderId === activeFilter;
      return true;
    });
  }, [notesList, activeFilter]);

  // Ảnh tổng hợp của toàn bộ thư mục đang xem
  const folderGalleryItems = useMemo<LightboxImageItem[]>(() => {
    const allowedNoteIds = new Set(scopedNotes.map((n) => n.id));
    return imageMetas
      .filter((meta) => allowedNoteIds.has(meta.noteId))
      .map((meta) => ({
        attachmentId: meta.id,
        name: meta.name,
        noteId: meta.noteId,
        noteTitle: notesMap[meta.noteId]?.title || 'Ghi chú chưa có tiêu đề',
        createdAt: meta.createdAt,
      }));
  }, [scopedNotes, imageMetas, notesMap]);

  // Tìm kiếm nhanh theo tiêu đề hoặc nội dung, ghim nổi lên đầu
  const visibleNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedNotes
      .filter((note) => {
        if (!q) return true;
        return (
          note.title.toLowerCase().includes(q) ||
          note.contentText.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [scopedNotes, searchQuery]);

  // Tự động chọn ghi chú đầu tiên khi mở app hoặc khi ghi chú cũ bị xóa
  useEffect(() => {
    if (initializing) return;
    if (selectedNoteId && notesList.some((n) => n.id === selectedNoteId)) {
      return;
    }
    setSelectedNoteId(visibleNotes[0]?.id ?? null);
  }, [initializing, notesList, visibleNotes, selectedNoteId]);

  const selectedNote = useMemo(
    () => notesList.find((n) => n.id === selectedNoteId) ?? null,
    [notesList, selectedNoteId]
  );

  const activeHeader = useMemo(() => {
    if (activeFilter === 'all') {
      return { title: 'Tất cả ghi chú', icon: '📚' };
    }
    if (activeFilter === 'pinned') {
      return { title: 'Yêu thích (Ghim)', icon: '📌' };
    }
    const folder = foldersMap[activeFilter];
    return {
      title: folder?.name ?? 'Thư mục',
      icon: folder?.icon ?? '📁',
    };
  }, [activeFilter, foldersMap]);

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

  // --- Hành động Ghi chú ---
  const handleCreateNote = async () => {
    const now = Date.now();
    const folderId =
      activeFilter !== 'all' && activeFilter !== 'pinned' ? activeFilter : null;

    const note: Note = {
      id: crypto.randomUUID(),
      folderId,
      title: '',
      contentHtml: '',
      contentText: '',
      imageIds: [],
      attachmentIds: [],
      coverImageId: null,
      paperStyle: 'plain',
      isPinned: activeFilter === 'pinned',
      createdAt: now,
      updatedAt: now,
    };

    try {
      await db.notes.add(note);
      setActiveTab('notes');
      setSelectedNoteId(note.id);
      setMobileShowEditor(true);
      showToast('Đã tạo trang ghi chú mới', 'success');
    } catch (err) {
      console.error(err);
      showToast('Không thể tạo ghi chú mới.', 'error');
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
      >
    >
  ) => {
    try {
      await db.notes.update(noteId, {
        ...changes,
        updatedAt: Date.now(),
      });
      if (typeof changes.isPinned === 'boolean') {
        showToast(
          changes.isPinned
            ? 'Đã ghim vào Yêu thích'
            : 'Đã bỏ ghim ghi chú',
          'info'
        );
      }
    } catch (err) {
      console.error(err);
      showToast('Không thể lưu thay đổi ghi chú.', 'error');
    }
  };

  const handleConfirmDeleteNote = async () => {
    if (!noteToDelete) return;
    const target = noteToDelete;
    setNoteToDelete(null);
    try {
      await deleteNoteWithAttachments(target.id);
      if (selectedNoteId === target.id) {
        setSelectedNoteId(null);
        setMobileShowEditor(false);
      }
      showToast('Đã xóa ghi chú vĩnh viễn', 'info');
    } catch (err) {
      console.error(err);
      showToast('Không thể xóa ghi chú.', 'error');
    }
  };

  // --- Hình ảnh & Tài liệu ---
  const handleUploadImages = async (
    noteId: string,
    files: File[],
    options?: { asCover?: boolean }
  ): Promise<Attachment[]> => {
    const uploaded: Attachment[] = [];
    try {
      for (const file of files) {
        if (!file.type.startsWith('image/')) continue;
        const att = await addImageToNote(noteId, file, options);
        uploaded.push(att);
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
      await removeImageFromNote(noteId, attachmentId);
      showToast('Đã xóa hình ảnh khỏi ghi chú', 'info');
    } catch (err) {
      console.error(err);
      showToast('Không thể xóa hình ảnh.', 'error');
    }
  };

  const handleRemoveCoverImage = async (noteId: string) => {
    try {
      await removeCoverImageFromNote(noteId);
      showToast('Đã gỡ ảnh bìa trang', 'info');
    } catch (err) {
      console.error(err);
      showToast('Không thể gỡ ảnh bìa.', 'error');
    }
  };

  const handleUploadFiles = async (noteId: string, files: File[]) => {
    let count = 0;
    let errorMsg = '';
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
    if (count > 0) {
      showToast(`Đã đính kèm ${count} tài liệu vào ghi chú`, 'success');
    }
    if (errorMsg) {
      showToast(errorMsg, 'error');
    }
  };

  const handleRemoveFile = async (noteId: string, attachmentId: string) => {
    try {
      await removeFileAttachmentFromNote(noteId, attachmentId);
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
    if (!selectedNote) return;
    const noteImages: LightboxImageItem[] = imageMetas
      .filter((img) => img.noteId === selectedNote.id)
      .map((img) => ({
        attachmentId: img.id,
        name: img.name,
        noteId: selectedNote.id,
        noteTitle: selectedNote.title || 'Ghi chú chưa có tiêu đề',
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
          noteId: selectedNote.id,
          noteTitle: selectedNote.title || 'Ghi chú chưa có tiêu đề',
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
      {/* Cột 1: Thanh thư mục (Desktop thu gọn được / Mobile Drawer trượt) */}
      <AppSidebar
        folders={foldersList}
        activeFilter={activeFilter}
        totalNotesCount={notesList.length}
        pinnedNotesCount={pinnedCount}
        folderNoteCounts={folderNoteCounts}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileDrawerOpen}
        themeMode={mode}
        accentColor={accent}
        canInstallApp={canInstallNative || showIosGuide}
        onSelectFilter={(filter) => {
          setActiveFilter(filter);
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
        onOpenBackupRestore={() => setBackupModalOpen(true)}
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

      {/* Cột 2: Danh sách ghi chú (List / Card Grid) & chuyển Tab Ghi chú / Thư viện ảnh */}
      <div
        className={`h-full w-full shrink-0 md:block md:w-[320px] xl:w-[368px] ${
          mobileShowEditor || activeTab === 'gallery' ? 'hidden' : 'block'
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
          onCreateNote={() => void handleCreateNote()}
          onOpenMobileMenu={() => setMobileDrawerOpen(true)}
        />
      </div>

      {/* Cột 3: Thư viện ảnh thư mục HOẶC Trình soạn thảo Rich-Text */}
      {activeTab === 'gallery' ? (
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
          <NoteStudioEditor
            note={selectedNote}
            folders={foldersList}
            fileAttachments={fileAttachments}
            onUpdateNote={handleUpdateNote}
            onDeleteNote={(n) => setNoteToDelete(n)}
            onUploadImages={handleUploadImages}
            onRemoveImage={handleRemoveImage}
            onRemoveCoverImage={handleRemoveCoverImage}
            onUploadFiles={handleUploadFiles}
            onRemoveFile={handleRemoveFile}
            onPreviewFile={(att) => setPreviewAttachment(att)}
            onExportPdf={handleExportPdf}
            onExportDocx={handleExportDocx}
            onOpenLightbox={handleOpenNoteLightbox}
            onCreateNote={() => void handleCreateNote()}
            onBackMobile={() => setMobileShowEditor(false)}
          />
        </div>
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

      {/* Cài đặt Sao lưu & Khôi phục JSON */}
      <BackupRestoreModal
        open={backupModalOpen}
        onClose={() => setBackupModalOpen(false)}
        onNotify={(msg, type) => showToast(msg, type)}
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

      {/* Xác nhận xóa ghi chú */}
      <ConfirmActionModal
        open={Boolean(noteToDelete)}
        title="Xóa vĩnh viễn ghi chú này?"
        description={`Ghi chú "${noteToDelete?.title.trim() || 'Chưa có tiêu đề'}" cùng toàn bộ hình ảnh và tệp đính kèm bên trong sẽ bị xóa khỏi thiết bị.`}
        confirmLabel="Xóa ghi chú"
        onConfirm={() => void handleConfirmDeleteNote()}
        onCancel={() => setNoteToDelete(null)}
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
    <ToastProvider>
      <AtelierNotebookApp />
    </ToastProvider>
  );
}
