import {
  FileText,
  Images,
  LayoutGrid,
  List,
  Menu,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { Folder, FolderTab, Note, ViewMode } from '../types';
import { NoteCard } from './NoteCard';

interface NoteListProps {
  headerTitle: string;
  headerIcon?: string;
  notes: Note[];
  foldersMap: Record<string, Folder>;
  selectedNoteId: string | null;
  searchQuery: string;
  viewMode: ViewMode;
  activeTab: FolderTab;
  galleryCount: number;
  onTabChange: (tab: FolderTab) => void;
  onSearchChange: (value: string) => void;
  onViewModeChange: (mode: ViewMode) => void;
  onSelectNote: (noteId: string) => void;
  onCreateNote: () => void;
  onOpenMobileMenu: () => void;
}

export function NoteList({
  headerTitle,
  headerIcon,
  notes,
  foldersMap,
  selectedNoteId,
  searchQuery,
  viewMode,
  activeTab,
  galleryCount,
  onTabChange,
  onSearchChange,
  onViewModeChange,
  onSelectNote,
  onCreateNote,
  onOpenMobileMenu,
}: NoteListProps) {
  const hasSearch = searchQuery.trim().length > 0;

  return (
    <section className="flex h-full flex-col border-r border-stone-200/80 bg-stone-50/70 dark:border-zinc-800 dark:bg-zinc-950">
      {/* Thanh tiêu đề & nút hành động */}
      <div className="border-b border-stone-200/80 bg-white/85 px-4 py-3.5 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-950/90">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="Mở menu thư mục"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 transition-colors hover:bg-stone-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="min-w-0">
              <h2 className="flex items-center gap-1.5 truncate text-base font-bold text-stone-900 dark:text-zinc-100">
                {headerIcon && <span>{headerIcon}</span>}
                <span className="truncate">{headerTitle}</span>
              </h2>
              <p className="text-xs text-stone-500 dark:text-zinc-400">
                {notes.length} ghi chú • {galleryCount} ảnh
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCreateNote}
            className="flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-accent-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-accent-700 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            <span>Mới</span>
          </button>
        </div>

        {/* Tab chuyển nhanh Ghi chú / Thư viện ảnh của thư mục */}
        <div
          className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1 dark:bg-zinc-900"
          role="tablist"
          aria-label="Chế độ xem thư mục"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'notes'}
            onClick={() => onTabChange('notes')}
            className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'notes'
                ? 'bg-white text-accent-600 shadow-sm dark:bg-zinc-800 dark:text-accent-500'
                : 'text-stone-600 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Ghi chú</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'gallery'}
            onClick={() => onTabChange('gallery')}
            className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'gallery'
                ? 'bg-white text-accent-600 shadow-sm dark:bg-zinc-800 dark:text-accent-500'
                : 'text-stone-600 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            <Images className="h-3.5 w-3.5" />
            <span>Thư viện ảnh</span>
            <span className="rounded-full bg-stone-200/80 px-1.5 py-0.5 text-[10px] font-bold text-stone-600 dark:bg-zinc-700 dark:text-zinc-300">
              {galleryCount}
            </span>
          </button>
        </div>

        {/* Thanh tìm kiếm nhanh + chuyển kiểu xem Danh sách / Lưới thẻ */}
        {activeTab === 'notes' && (
          <div className="mt-3 flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400 dark:text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Tìm tiêu đề hoặc nội dung..."
                className="min-h-[42px] w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-9 pr-8 text-sm text-stone-800 placeholder:text-stone-400 transition-colors focus:border-accent-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-accent-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:bg-zinc-900"
              />
              {hasSearch && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-200/70 hover:text-stone-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div
              className="flex shrink-0 items-center rounded-xl border border-stone-200 bg-stone-100/80 p-1 dark:border-zinc-800 dark:bg-zinc-900"
              role="group"
              aria-label="Chế độ xem danh sách ghi chú"
            >
              <button
                type="button"
                onClick={() => onViewModeChange('list')}
                title="Xem dạng danh sách gọn"
                aria-label="Xem dạng danh sách gọn"
                className={`flex h-9 w-9 items-center justify-center rounded-lg transition-all ${
                  viewMode === 'list'
                    ? 'bg-white text-accent-600 shadow-sm dark:bg-zinc-800 dark:text-accent-500'
                    : 'text-stone-500 hover:text-stone-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange('grid')}
                title="Xem dạng lưới thẻ có ảnh bìa"
                aria-label="Xem dạng lưới thẻ có ảnh bìa"
                className={`flex h-9 w-9 items-center justify-center rounded-lg transition-all ${
                  viewMode === 'grid'
                    ? 'bg-white text-accent-600 shadow-sm dark:bg-zinc-800 dark:text-accent-500'
                    : 'text-stone-500 hover:text-stone-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Vùng danh sách cuộn được */}
      <div className="flex-1 overflow-y-auto p-3">
        {notes.length === 0 ? (
          <div className="flex h-full min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-white/50 p-6 text-center dark:border-zinc-800 dark:bg-zinc-900/40">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-50 text-accent-600 dark:bg-accent-500/15 dark:text-accent-500">
              {hasSearch ? (
                <Search className="h-6 w-6" />
              ) : (
                <Sparkles className="h-6 w-6" />
              )}
            </div>
            <h3 className="mt-4 text-sm font-semibold text-stone-900 dark:text-zinc-100">
              {hasSearch
                ? 'Không tìm thấy ghi chú phù hợp'
                : 'Chưa có ghi chú nào ở đây'}
            </h3>
            <p className="mt-1.5 max-w-[230px] text-xs leading-relaxed text-stone-500 dark:text-zinc-400">
              {hasSearch
                ? `Thử tìm bằng từ khóa khác hoặc xóa bộ lọc "${searchQuery}".`
                : 'Ghi lại một ý tưởng nhanh, nhật ký hôm nay hoặc lưu kèm hình ảnh yêu thích.'}
            </p>

            {hasSearch ? (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="mt-4 min-h-[42px] rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
              >
                Xóa từ khóa tìm kiếm
              </button>
            ) : (
              <button
                type="button"
                onClick={onCreateNote}
                className="mt-4 flex min-h-[42px] items-center gap-1.5 rounded-xl bg-accent-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-accent-700 active:scale-[0.98]"
              >
                <FileText className="h-4 w-4" />
                <span>Tạo ghi chú đầu tiên</span>
              </button>
            )}
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {notes.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                folder={note.folderId ? foldersMap[note.folderId] : undefined}
                selected={note.id === selectedNoteId}
                viewMode="grid"
                onSelect={() => onSelectNote(note.id)}
              />
            ))}
          </div>
        ) : (
          <div className="space-y-1.5">
            {notes.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                folder={note.folderId ? foldersMap[note.folderId] : undefined}
                selected={note.id === selectedNoteId}
                viewMode="list"
                onSelect={() => onSelectNote(note.id)}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
