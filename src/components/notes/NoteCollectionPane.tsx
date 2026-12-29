import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  FileText,
  Images,
  LayoutGrid,
  List,
  Menu,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { getNoteTemplates } from '../../data/noteTemplates';
import type {
  Folder,
  FolderTab,
  Note,
  NoteTemplate,
  ViewMode,
} from '../../types/notebook';
import { NoteListItem } from './NoteListItem';

interface NoteCollectionPaneProps {
  headerTitle: string;
  headerIcon: string;
  notes: Note[];
  foldersMap: Record<string, Folder>;
  selectedNoteId: string | null;
  searchQuery: string;
  viewMode: ViewMode;
  activeTab: FolderTab;
  galleryCount: number;
  isTrashView: boolean;
  onTabChange: (tab: FolderTab) => void;
  onSearchChange: (q: string) => void;
  onViewModeChange: (mode: ViewMode) => void;
  onSelectNote: (noteId: string) => void;
  onCreateNote: () => void;
  onCreateNoteFromTemplate: (template: NoteTemplate) => void;
  onRestoreNote: (note: Note) => void;
  onPermanentDeleteNote: (note: Note) => void;
  onEmptyTrash: () => void;
  onOpenMobileMenu: () => void;
}

export function NoteCollectionPane({
  headerTitle,
  headerIcon,
  notes,
  foldersMap,
  selectedNoteId,
  searchQuery,
  viewMode,
  activeTab,
  galleryCount,
  isTrashView,
  onTabChange,
  onSearchChange,
  onViewModeChange,
  onSelectNote,
  onCreateNote,
  onCreateNoteFromTemplate,
  onRestoreNote,
  onPermanentDeleteNote,
  onEmptyTrash,
  onOpenMobileMenu,
}: NoteCollectionPaneProps) {
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const templateMenuRef = useRef<HTMLDivElement>(null);
  const templates = useMemo(() => getNoteTemplates(), []);

  useEffect(() => {
    if (!templateMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        templateMenuRef.current &&
        !templateMenuRef.current.contains(e.target as Node)
      ) {
        setTemplateMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [templateMenuOpen]);

  return (
    <section
      aria-label="Danh sách ghi chú"
      className="flex h-full flex-col border-r border-stone-200/80 bg-[#f7f5f0] dark:border-zinc-800/80 dark:bg-[#15151b]"
    >
      {/* Tiêu đề khu vực + Nút tạo ghi chú mới / Mẫu hoặc Dọn sạch thùng rác */}
      <div className="border-b border-stone-200/80 px-4 pb-3.5 pt-3.5 dark:border-zinc-800/80">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="Mở menu thư mục"
              className="t-press flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-stone-200/90 bg-white text-stone-700 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h2 className="flex items-center gap-1.5 truncate text-base font-extrabold text-stone-900 dark:text-zinc-50">
                <span>{headerIcon}</span>
                <span className="truncate">{headerTitle}</span>
              </h2>
              <p className="text-xs text-stone-500 dark:text-zinc-400">
                {isTrashView
                  ? `${notes.length} ghi chú trong thùng rác`
                  : `${notes.length} ghi chú • ${galleryCount} hình ảnh`}
              </p>
            </div>
          </div>

          {isTrashView ? (
            <button
              type="button"
              disabled={notes.length === 0}
              onClick={onEmptyTrash}
              className="t-press flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-2xl bg-rose-600 px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Dọn sạch thùng rác</span>
            </button>
          ) : (
            <div ref={templateMenuRef} className="relative flex shrink-0 items-center">
              <button
                type="button"
                onClick={onCreateNote}
                className="t-press flex min-h-[42px] items-center gap-1.5 rounded-l-2xl bg-accent-600 pl-3.5 pr-2.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-accent-700"
              >
                <Plus className="h-4 w-4 stroke-[2.5]" />
                <span>Mới</span>
              </button>
              <button
                type="button"
                onClick={() => setTemplateMenuOpen((prev) => !prev)}
                title="Chọn mẫu ghi chú có sẵn"
                aria-label="Chọn mẫu ghi chú có sẵn"
                aria-expanded={templateMenuOpen}
                className="t-press flex min-h-[42px] w-9 items-center justify-center rounded-r-2xl border-l border-white/25 bg-accent-600 text-white shadow-sm hover:bg-accent-700"
              >
                <ChevronDown className="h-4 w-4" />
              </button>

              {templateMenuOpen && (
                <div className="glass-popover t-popover absolute right-0 top-12 z-40 w-72 rounded-2xl p-2 text-stone-900 dark:text-zinc-100">
                  <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                    Tạo nhanh từ mẫu có sẵn
                  </p>
                  <div className="mt-1 space-y-1">
                    {templates.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          setTemplateMenuOpen(false);
                          onCreateNoteFromTemplate(tpl);
                        }}
                        className="t-press flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition hover:bg-stone-100 dark:hover:bg-zinc-800"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-base dark:bg-accent-500/15">
                          {tpl.icon}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-stone-900 dark:text-zinc-100">
                            {tpl.name}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-stone-500 dark:text-zinc-400">
                            {tpl.description}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Chuyển Tab: Ghi chú / Thư viện ảnh (ẩn trong Thùng rác) */}
        {!isTrashView && (
          <div
            role="tablist"
            aria-label="Chế độ nội dung thư mục"
            className="mt-3 grid grid-cols-2 rounded-2xl bg-stone-200/70 p-1 dark:bg-zinc-900/90"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'notes'}
              onClick={() => onTabChange('notes')}
              className={`t-press flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition ${
                activeTab === 'notes'
                  ? 'bg-white text-stone-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-50'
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
              className={`t-press flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition ${
                activeTab === 'gallery'
                  ? 'bg-white text-stone-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-50'
                  : 'text-stone-600 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <Images className="h-3.5 w-3.5" />
              <span>Thư viện ảnh ({galleryCount})</span>
            </button>
          </div>
        )}

        {/* Ô tìm kiếm nhanh + Chuyển đổi List / Card Grid */}
        {(activeTab === 'notes' || isTrashView) && (
          <div className="mt-3 flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400 dark:text-zinc-500" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Tìm tiêu đề, nội dung hoặc #thẻ..."
                aria-label="Tìm kiếm ghi chú"
                className="min-h-[42px] w-full rounded-2xl border border-stone-200/90 bg-white/90 py-2 pl-9 pr-9 text-xs font-medium text-stone-800 outline-none transition placeholder:text-stone-400 focus:border-accent-500 focus:ring-2 focus:ring-accent-500/20 dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-100 dark:placeholder:text-zinc-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div
              className="flex shrink-0 items-center rounded-2xl border border-stone-200/90 bg-white/90 p-0.5 dark:border-zinc-800 dark:bg-zinc-900/90"
              role="group"
              aria-label="Kiểu hiển thị ghi chú"
            >
              <button
                type="button"
                onClick={() => onViewModeChange('list')}
                title="Danh sách gọn (List)"
                aria-label="Xem dạng danh sách"
                aria-pressed={viewMode === 'list'}
                className={`t-press flex h-[42px] w-[42px] items-center justify-center rounded-xl md:h-9 md:w-9 ${
                  viewMode === 'list'
                    ? 'bg-accent-600 text-white shadow-sm'
                    : 'text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange('grid')}
                title="Lưới thẻ có ảnh bìa (Card Grid)"
                aria-label="Xem dạng lưới thẻ"
                aria-pressed={viewMode === 'grid'}
                className={`t-press flex h-[42px] w-[42px] items-center justify-center rounded-xl md:h-9 md:w-9 ${
                  viewMode === 'grid'
                    ? 'bg-accent-600 text-white shadow-sm'
                    : 'text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Vùng cuộn danh sách ghi chú */}
      <div className="flex-1 overflow-y-auto p-3">
        {notes.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-5 py-10 text-center">
            <div
              className={`flex h-14 w-14 items-center justify-center rounded-3xl ${
                isTrashView
                  ? 'bg-stone-200/70 text-stone-500 dark:bg-zinc-800 dark:text-zinc-400'
                  : 'bg-accent-50 text-accent-600 dark:bg-accent-500/15 dark:text-accent-400'
              }`}
            >
              {isTrashView ? (
                <Trash2 className="h-6 w-6" />
              ) : (
                <Sparkles className="h-6 w-6" />
              )}
            </div>
            <h3 className="mt-4 text-sm font-bold text-stone-800 dark:text-zinc-100">
              {searchQuery
                ? 'Không tìm thấy ghi chú phù hợp'
                : isTrashView
                  ? 'Thùng rác đang trống'
                  : 'Chưa có ghi chú nào ở đây'}
            </h3>
            <p className="mt-1.5 max-w-[235px] text-xs leading-relaxed text-stone-500 dark:text-zinc-400">
              {searchQuery
                ? `Thử từ khóa khác hoặc xóa bộ lọc "${searchQuery}".`
                : isTrashView
                  ? 'Các ghi chú bạn xóa sẽ nằm tạm tại đây để bạn có thể khôi phục bất cứ lúc nào.'
                  : 'Bắt đầu ghi lại ý tưởng mới hoặc chọn nhanh một mẫu có sẵn bên trên.'}
            </p>
            {searchQuery ? (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="t-press mt-4 min-h-[42px] rounded-2xl border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
              >
                Xóa tìm kiếm
              </button>
            ) : !isTrashView ? (
              <button
                type="button"
                onClick={onCreateNote}
                className="t-press mt-4 flex min-h-[42px] items-center gap-1.5 rounded-2xl bg-accent-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-accent-700"
              >
                <Plus className="h-4 w-4" />
                <span>Tạo ghi chú mới</span>
              </button>
            ) : null}
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-2">
            {notes.map((note) => (
              <NoteListItem
                key={note.id}
                note={note}
                folder={note.folderId ? foldersMap[note.folderId] : undefined}
                selected={note.id === selectedNoteId}
                viewMode="grid"
                isTrashView={isTrashView}
                onSelect={onSelectNote}
                onRestore={onRestoreNote}
                onPermanentDelete={onPermanentDeleteNote}
              />
            ))}
          </div>
        ) : (
          <div className="space-y-1.5">
            {notes.map((note) => (
              <NoteListItem
                key={note.id}
                note={note}
                folder={note.folderId ? foldersMap[note.folderId] : undefined}
                selected={note.id === selectedNoteId}
                viewMode="list"
                isTrashView={isTrashView}
                onSelect={onSelectNote}
                onRestore={onRestoreNote}
                onPermanentDelete={onPermanentDeleteNote}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
