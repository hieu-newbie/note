import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { AlertCircle, Loader2, Menu, RefreshCw } from 'lucide-react';
import { BackupRestoreModal } from './components/BackupRestoreModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DocumentPreviewModal } from './components/DocumentPreviewModal';
import { FolderGallery } from './components/FolderGallery';
import { FolderModal } from './components/FolderModal';
import { ImageLightbox } from './components/ImageLightbox';
import { IosInstallGuideModal } from './components/IosInstallGuideModal';
import { NoteEditor } from './components/NoteEditor';
import { NoteList } from './components/NoteList';
import { PwaUpdateBanner } from './components/PwaUpdateBanner';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/ToastContainer';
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
} from './db/database';
import { ensureInitialData } from './db/seed';
import { usePwaInstall } from './hooks/usePwaInstall';
import { useTheme } from './hooks/useTheme';
import type {
  ActiveFolderFilter,
  Attachment,
  Folder,
  FolderTab,
  LightboxImageItem,
  Note,
  ViewMode,
} from './types';
import { exportNoteToDocx, exportNoteToPdf } from './utils/exportNote';

function NotebookWorkspace() {
  const { mode, accent, toggleMode, setAccent } = useTheme();
  const { canInstallNative, showIosGuide, promptInstall } = usePwaInstall();
  const { showToast } = useToast();

  // Trạng thái khởi tạo IndexedDB lần đầu
  const [initializing, setInitializing] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);

  // Trạng thái điều hướng & giao diện
  const [activeFilter, setActiveFilter] = useState<ActiveFolderFilter>('all');
  const [activeTab, setActiveTab] = useState<FolderTab>('notes');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [mobileShowEditor, setMobileShowEditor] = useState(false);

  // Lightbox ảnh, Xem trước tài liệu PDF/DOCX và Sao lưu/Khôi phục JSON
  const [lightboxItems, setLightboxItems] = useState<LightboxImageItem[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [previewAttachment, setPreviewAttachment] = useState<Attachment | null>(
    null
  );
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  // Modal thư mục & hộp thoại xác nhận xóa
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<Folder | null>(null);
  const [folderToDelete, setFolderToDelete] = useState<Folder | null>(null);
  const [noteToDelete, setNoteToDelete] = useState<Note | null>(null);

  // Khởi tạo dữ liệu mẫu 2 thư mục + 2 ghi chú khi mở lần đầu
  useEffect(() => {
    let mounted = true;
    ensureInitialData()
      .then(() => {
        if (mounted) setInitializing(false);
      })
      .catch((err) => {
        console.error('Lỗi khởi tạo IndexedDB:', err);
        if (mounted) {
          setInitError(
            'Không thể truy cập bộ nhớ cục bộ (IndexedDB) trên trình duyệt này.'
          );
          setInitializing(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  // Lắng nghe dữ liệu thời gian thực từ IndexedDB
  const folders = useLiveQuery(
    () => db.folders.orderBy('createdAt').toArray(),
    []
  );
  const allNotes = useLiveQuery(
    () => db.notes.orderBy('updatedAt').reverse().toArray(),
    []
  );
  // Chỉ lấy danh sách metadata ảnh (bỏ trường data Blob khỏi RAM danh sách)
  const allImageMeta = useLiveQuery(async () => {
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
  const notesList = allNotes ?? [];
  const imageMetaList = allImageMeta ?? [];
  const noteFileAttachments = selectedNoteFiles ?? [];

  const foldersMap = useMemo(() => {
    const map: Record<string, Folder> = {};
    for (const folder of foldersList) {
      map[folder.id] = folder;
    }
    return map;
  }, [foldersList]);

  const notesMap = useMemo(() => {
    const map: Record<string, Note> = {};
    for (const note of notesList) {
      map[note.id] = note;
    }
    return map;
  }, [notesList]);

  // Đếm số lượng ghi chú cho từng thư mục và mục mặc định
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

  // Ghi chú thuộc bộ lọc thư mục hiện tại
  const folderScopedNotes = useMemo(() => {
    return notesList.filter((note) => {
      if (activeFilter === 'pinned') return note.isPinned;
      if (activeFilter !== 'all') return note.folderId === activeFilter;
      return true;
    });
  }, [notesList, activeFilter]);

  // Toàn bộ ảnh của các ghi chú thuộc thư mục đang chọn
  const folderGalleryItems = useMemo<LightboxImageItem[]>(() => {
    const allowedNoteIds = new Set(folderScopedNotes.map((n) => n.id));
    return imageMetaList
      .filter((img) => allowedNoteIds.has(img.noteId))
      .map((img) => ({
        attachmentId: img.id,
        name: img.name,
        noteId: img.noteId,
        noteTitle: notesMap[img.noteId]?.title || 'Ghi chú chưa có tiêu đề',
        createdAt: img.createdAt,
      }));
  }, [folderScopedNotes, imageMetaList, notesMap]);

  // Lọc ghi chú theo từ khóa tìm kiếm, ưu tiên ghi chú ghim lên đầu
  const filteredNotes = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return folderScopedNotes
      .filter((note) => {
        if (!normalizedQuery) return true;
        return (
          note.title.toLowerCase().includes(normalizedQuery) ||
          note.contentText.toLowerCase().includes(normalizedQuery)
        );
      })
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [folderScopedNotes, searchQuery]);

  // Tự chọn ghi chú đầu tiên trên màn hình lớn khi khởi chạy
  useEffect(() => {
    if (initializing) return;
    if (selectedNoteId && notesList.some((n) => n.id === selectedNoteId)) {
      return;
    }
    if (filteredNotes.length > 0) {
      setSelectedNoteId(filteredNotes[0].id);
    } else {
      setSelectedNoteId(null);
    }
  }, [initializing, filteredNotes, notesList, selectedNoteId]);

  const selectedNote = useMemo(
    () => notesList.find((n) => n.id === selectedNoteId) ?? null,
    [notesList, selectedNoteId]
  );

  // Tiêu đề khu vực danh sách ghi chú
  const listHeader = useMemo(() => {
    if (activeFilter === 'all') {
      return { title: 'Tất cả ghi chú', icon: '📚' };
    }
    if (activeFilter === 'pinned') {
      return { title: 'Yêu thích (Ghim)', icon: '📌' };
    }
    const folder = foldersMap[activeFilter];
    return {
      title: folder ? folder.name : 'Thư mục',
      icon: folder?.icon ?? '📁',
    };
  }, [activeFilter, foldersMap]);

  // --- Các hàm xử lý Thư mục ---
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
        const newFolder: Folder = {
          id: crypto.randomUUID(),
          name: data.name,
          icon: data.icon,
          color: data.color,
          createdAt: now,
          updatedAt: now,
        };
        await db.folders.add(newFolder);
        setActiveFilter(newFolder.id);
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
        `Đã xóa thư mục "${target.name}". Các ghi chú bên trong vẫn được giữ an toàn.`,
        'info'
      );
    } catch (err) {
      console.error(err);
      showToast('Có lỗi khi xóa thư mục.', 'error');
    }
  };

  // --- Các hàm xử lý Ghi chú ---
  const handleCreateNote = async () => {
    const now = Date.now();
    const targetFolderId =
      activeFilter !== 'all' && activeFilter !== 'pinned' ? activeFilter : null;

    const newNote: Note = {
      id: crypto.randomUUID(),
      folderId: targetFolderId,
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
      await db.notes.add(newNote);
      setActiveTab('notes');
      setSelectedNoteId(newNote.id);
      setMobileShowEditor(true);
      showToast('Đã tạo ghi chú mới', 'success');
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
            ? 'Đã ghim ghi chú vào Yêu thích'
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
      showToast('Đã xóa ghi chú', 'info');
    } catch (err) {
      console.error(err);
      showToast('Không thể xóa ghi chú.', 'error');
    }
  };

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
            ? 'Đã cập nhật ảnh bìa trang ghi chú'
            : `Đã lưu ${uploaded.length} ảnh vào ghi chú`,
          'success'
        );
      } else {
        showToast('Vui lòng chọn tệp hình ảnh hợp lệ.', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Không thể lưu ảnh vào IndexedDB.', 'error');
    }
    return uploaded;
  };

  const handleRemoveImage = async (noteId: string, attachmentId: string) => {
    try {
      await removeImageFromNote(noteId, attachmentId);
      showToast('Đã xóa ảnh khỏi ghi chú', 'info');
    } catch (err) {
      console.error(err);
      showToast('Không thể xóa ảnh.', 'error');
    }
  };

  const handleRemoveCoverImage = async (noteId: string) => {
    try {
      await removeCoverImageFromNote(noteId);
      showToast('Đã gỡ ảnh bìa', 'info');
    } catch (err) {
      console.error(err);
      showToast('Không thể gỡ ảnh bìa.', 'error');
    }
  };

  // --- Đính kèm & Xuất tài liệu (.pdf / .docx) ---
  const handleUploadFiles = async (noteId: string, files: File[]) => {
    let added = 0;
    let lastError = '';
    for (const file of files) {
      try {
        await addFileAttachmentToNote(noteId, file);
        added += 1;
      } catch (err) {
        lastError =
          err instanceof Error
            ? err.message
            : 'Chỉ hỗ trợ đính kèm tệp .pdf và .docx.';
      }
    }
    if (added > 0) {
      showToast(`Đã đính kèm ${added} tài liệu vào ghi chú`, 'success');
    }
    if (lastError) {
      showToast(lastError, 'error');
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
      showToast('Đã xuất ghi chú sang tệp PDF thành công!', 'success');
    } catch (err) {
      console.error('Lỗi xuất PDF:', err);
      showToast('Không thể xuất tệp PDF. Vui lòng thử lại.', 'error');
    }
  };

  const handleExportDocx = async (note: Note) => {
    try {
      await exportNoteToDocx(note);
      showToast('Đã xuất ghi chú sang tệp Word (.docx) thành công!', 'success');
    } catch (err) {
      console.error('Lỗi xuất DOCX:', err);
      showToast('Không thể xuất tệp Word (.docx). Vui lòng thử lại.', 'error');
    }
  };

  // Mở Lightbox từ một ảnh trong ghi chú hiện tại
  const handleOpenNoteLightbox = (attachmentId: string, caption?: string) => {
    if (!selectedNote) return;
    const noteImages: LightboxImageItem[] = imageMetaList
      .filter((img) => img.noteId === selectedNote.id)
      .map((img) => ({
        attachmentId: img.id,
        name: img.name,
        noteId: selectedNote.id,
        noteTitle: selectedNote.title || 'Ghi chú chưa có tiêu đề',
        caption: img.id === attachmentId ? caption : undefined,
        createdAt: img.createdAt,
      }));

    const idx = noteImages.findIndex(
      (item) => item.attachmentId === attachmentId
    );
    if (idx >= 0) {
      setLightboxItems(noteImages);
      setLightboxIndex(idx);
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

  if (initializing || folders === undefined || allNotes === undefined) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-stone-50 p-6 text-center dark:bg-zinc-950">
        <Loader2 className="h-9 w-9 animate-spin text-accent-600" />
        <p className="mt-4 text-sm font-medium text-stone-600 dark:text-zinc-300">
          Đang mở sổ tay cục bộ của bạn...
        </p>
      </div>
    );
  }

  if (initError) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-stone-50 p-6 text-center dark:bg-zinc-950">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
          <AlertCircle className="h-7 w-7" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-stone-900 dark:text-zinc-100">
          Không thể khởi tạo cơ sở dữ liệu
        </h2>
        <p className="mt-2 max-w-md text-sm text-stone-600 dark:text-zinc-400">
          {initError}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-5 flex min-h-[44px] items-center gap-2 rounded-xl bg-accent-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-700"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Tải lại trang</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full overflow-hidden bg-stone-50 text-stone-900 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Cột 1: Thanh thư mục */}
      <Sidebar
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
        onOpenBackupRestore={() => setBackupModalOpen(true)}
        onInstallApp={async () => {
          if (canInstallNative) {
            const outcome = await promptInstall();
            if (outcome === 'accepted') {
              showToast('Đã cài đặt ứng dụng Sổ Tay Cá Nhân!', 'success');
            }
          } else if (showIosGuide) {
            setIosGuideOpen(true);
          }
        }}
        onToggleThemeMode={() => {
          toggleMode();
          showToast(
            mode === 'dark'
              ? 'Đã chuyển sang chế độ Sáng'
              : 'Đã chuyển sang chế độ Tối',
            'info'
          );
        }}
        onSelectAccent={(nextAccent) => {
          setAccent(nextAccent);
          showToast('Đã cập nhật tông màu nhấn', 'success');
        }}
      />

      {/* Cột 2: Danh sách ghi chú & thanh chuyển tab Ghi chú / Thư viện ảnh */}
      <div
        className={`h-full w-full shrink-0 md:block md:w-80 xl:w-96 ${
          mobileShowEditor || activeTab === 'gallery' ? 'hidden' : 'block'
        }`}
      >
        <NoteList
          headerTitle={listHeader.title}
          headerIcon={listHeader.icon}
          notes={filteredNotes}
          foldersMap={foldersMap}
          selectedNoteId={selectedNoteId}
          searchQuery={searchQuery}
          viewMode={viewMode}
          activeTab={activeTab}
          galleryCount={folderGalleryItems.length}
          onTabChange={(tab) => {
            setActiveTab(tab);
            if (tab === 'gallery') {
              setMobileShowEditor(false);
            }
          }}
          onSearchChange={setSearchQuery}
          onViewModeChange={setViewMode}
          onSelectNote={(id) => {
            setSelectedNoteId(id);
            setMobileShowEditor(true);
          }}
          onCreateNote={handleCreateNote}
          onOpenMobileMenu={() => setMobileDrawerOpen(true)}
        />
      </div>

      {/* Cột 3: Khu vực xem Thư viện ảnh HOẶC Trình soạn thảo sổ tay Rich-Text */}
      {activeTab === 'gallery' ? (
        <div className="flex h-full min-w-0 flex-1 flex-col bg-stone-50/50 dark:bg-zinc-950">
          <div className="flex items-center justify-between border-b border-stone-200/80 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950 md:hidden">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Mở menu thư mục"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
              >
                <Menu className="h-5 w-5" />
              </button>
              <span className="text-sm font-bold">
                {listHeader.icon} {listHeader.title}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('notes')}
              className="rounded-xl bg-accent-600 px-3 py-1.5 text-xs font-semibold text-white"
            >
              Về Ghi chú
            </button>
          </div>

          <FolderGallery
            folderTitle={listHeader.title}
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
          <NoteEditor
            note={selectedNote}
            folders={foldersList}
            fileAttachments={noteFileAttachments}
            onUpdateNote={handleUpdateNote}
            onDeleteNote={(note) => setNoteToDelete(note)}
            onUploadImages={handleUploadImages}
            onRemoveImage={handleRemoveImage}
            onRemoveCoverImage={handleRemoveCoverImage}
            onUploadFiles={handleUploadFiles}
            onRemoveFile={handleRemoveFile}
            onPreviewFile={(att) => setPreviewAttachment(att)}
            onExportPdf={handleExportPdf}
            onExportDocx={handleExportDocx}
            onOpenLightbox={handleOpenNoteLightbox}
            onCreateNote={handleCreateNote}
            onBackMobile={() => setMobileShowEditor(false)}
          />
        </div>
      )}

      {/* Trình xem ảnh phóng to toàn màn hình (Lightbox) */}
      <ImageLightbox
        items={lightboxItems}
        currentIndex={lightboxIndex}
        onChangeIndex={(nextIndex) => setLightboxIndex(nextIndex)}
        onClose={() => setLightboxIndex(null)}
      />

      {/* Hộp thoại xem trước trực tiếp tệp PDF / DOCX */}
      <DocumentPreviewModal
        attachment={previewAttachment}
        onClose={() => setPreviewAttachment(null)}
      />

      {/* Hộp thoại Sao lưu & Khôi phục (.json) */}
      <BackupRestoreModal
        open={backupModalOpen}
        onClose={() => setBackupModalOpen(false)}
        onNotify={(msg, type) => showToast(msg, type)}
      />

      {/* Modal tạo / sửa thư mục */}
      <FolderModal
        open={folderModalOpen}
        editingFolder={editingFolder}
        onClose={() => setFolderModalOpen(false)}
        onSubmit={handleSaveFolder}
      />

      {/* Xác nhận xóa thư mục */}
      <ConfirmDialog
        open={Boolean(folderToDelete)}
        title={`Xóa thư mục "${folderToDelete?.name ?? ''}"?`}
        description="Thư mục sẽ bị xóa, nhưng toàn bộ ghi chú bên trong vẫn được giữ nguyên trong mục Tất cả ghi chú."
        confirmLabel="Xóa thư mục"
        onConfirm={handleConfirmDeleteFolder}
        onCancel={() => setFolderToDelete(null)}
      />

      {/* Xác nhận xóa ghi chú */}
      <ConfirmDialog
        open={Boolean(noteToDelete)}
        title="Xóa ghi chú này?"
        description={`Ghi chú "${noteToDelete?.title.trim() || 'Chưa có tiêu đề'}" cùng toàn bộ ảnh và tệp đính kèm bên trong sẽ bị xóa vĩnh viễn khỏi thiết bị.`}
        confirmLabel="Xóa vĩnh viễn"
        onConfirm={handleConfirmDeleteNote}
        onCancel={() => setNoteToDelete(null)}
      />

      {/* Hướng dẫn 2 bước cài đặt PWA trên iOS Safari */}
      <IosInstallGuideModal
        open={iosGuideOpen}
        onClose={() => setIosGuideOpen(false)}
      />

      {/* Thông báo cập nhật bản mới / sẵn sàng offline */}
      <PwaUpdateBanner />

      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <NotebookWorkspace />
    </ToastProvider>
  );
}
