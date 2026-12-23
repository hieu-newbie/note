import {
  BookOpen,
  Database,
  Download,
  FolderPlus,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Pin,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AccentColor,
  ActiveFolderFilter,
  Folder,
  ThemeMode,
} from '../types';
import { ThemeSettingsMenu } from './ThemeSettingsMenu';

interface SidebarProps {
  folders: Folder[];
  activeFilter: ActiveFolderFilter;
  totalNotesCount: number;
  pinnedNotesCount: number;
  folderNoteCounts: Record<string, number>;
  collapsed: boolean;
  mobileOpen: boolean;
  themeMode: ThemeMode;
  accentColor: AccentColor;
  canInstallApp: boolean;
  onSelectFilter: (filter: ActiveFolderFilter) => void;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onCreateFolder: () => void;
  onEditFolder: (folder: Folder) => void;
  onDeleteFolder: (folder: Folder) => void;
  onOpenBackupRestore: () => void;
  onInstallApp: () => void;
  onToggleThemeMode: () => void;
  onSelectAccent: (accent: AccentColor) => void;
}

export function Sidebar({
  folders,
  activeFilter,
  totalNotesCount,
  pinnedNotesCount,
  folderNoteCounts,
  collapsed,
  mobileOpen,
  themeMode,
  accentColor,
  canInstallApp,
  onSelectFilter,
  onToggleCollapse,
  onCloseMobile,
  onCreateFolder,
  onEditFolder,
  onDeleteFolder,
  onOpenBackupRestore,
  onInstallApp,
  onToggleThemeMode,
  onSelectAccent,
}: SidebarProps) {
  const handleSelect = (filter: ActiveFolderFilter) => {
    onSelectFilter(filter);
    onCloseMobile();
  };

  const renderSidebarContent = (isMobileDrawer: boolean) => {
    const isCompact = !isMobileDrawer && collapsed;

    return (
      <div className="flex h-full flex-col bg-stone-100/90 dark:bg-zinc-900/95">
        {/* Header thương hiệu & nút thu gọn */}
        <div
          className={`flex items-center border-b border-stone-200/80 px-3.5 py-3.5 dark:border-zinc-800 ${
            isCompact ? 'justify-center' : 'justify-between'
          }`}
        >
          {!isCompact && (
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-600 text-white shadow-sm">
                <BookOpen className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-sm font-bold tracking-tight text-stone-900 dark:text-zinc-100">
                  Sổ Tay Cá Nhân
                </h1>
                <p className="truncate text-[11px] text-stone-500 dark:text-zinc-400">
                  Lưu cục bộ • Offline-first
                </p>
              </div>
            </div>
          )}

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Đóng thanh thư mục"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-stone-500 transition-colors hover:bg-stone-200/70 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              title={
                isCompact ? 'Mở rộng thanh thư mục' : 'Thu gọn thanh thư mục'
              }
              aria-label={
                isCompact ? 'Mở rộng thanh thư mục' : 'Thu gọn thanh thư mục'
              }
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-stone-500 transition-colors hover:bg-stone-200/80 hover:text-stone-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              {isCompact ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        {/* Nội dung cuộn được */}
        <div className="flex-1 overflow-y-auto px-2.5 py-3">
          {/* Mục mặc định */}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => handleSelect('all')}
              title="Tất cả ghi chú"
              className={`group flex min-h-[44px] w-full items-center rounded-xl px-3 py-2 text-sm font-medium transition-all ${
                isCompact ? 'justify-center px-0' : 'justify-between'
              } ${
                activeFilter === 'all'
                  ? 'bg-accent-600 text-white shadow-sm'
                  : 'text-stone-700 hover:bg-stone-200/70 dark:text-zinc-300 dark:hover:bg-zinc-800/80'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Layers className="h-4 w-4 shrink-0" />
                {!isCompact && <span className="truncate">Tất cả ghi chú</span>}
              </span>
              {!isCompact && (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    activeFilter === 'all'
                      ? 'bg-white/20 text-white'
                      : 'bg-stone-200/80 text-stone-600 dark:bg-zinc-800 dark:text-zinc-400'
                  }`}
                >
                  {totalNotesCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSelect('pinned')}
              title="Yêu thích (Ghim)"
              className={`group flex min-h-[44px] w-full items-center rounded-xl px-3 py-2 text-sm font-medium transition-all ${
                isCompact ? 'justify-center px-0' : 'justify-between'
              } ${
                activeFilter === 'pinned'
                  ? 'bg-accent-600 text-white shadow-sm'
                  : 'text-stone-700 hover:bg-stone-200/70 dark:text-zinc-300 dark:hover:bg-zinc-800/80'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Pin className="h-4 w-4 shrink-0" />
                {!isCompact && (
                  <span className="truncate">Yêu thích (Ghim)</span>
                )}
              </span>
              {!isCompact && (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    activeFilter === 'pinned'
                      ? 'bg-white/20 text-white'
                      : 'bg-stone-200/80 text-stone-600 dark:bg-zinc-800 dark:text-zinc-400'
                  }`}
                >
                  {pinnedNotesCount}
                </span>
              )}
            </button>
          </div>

          {/* Danh sách thư mục tùy biến */}
          <div className="mt-6">
            <div
              className={`mb-2 flex items-center ${
                isCompact ? 'justify-center' : 'justify-between px-2'
              }`}
            >
              {!isCompact && (
                <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                  Thư mục ({folders.length})
                </span>
              )}
              <button
                type="button"
                onClick={onCreateFolder}
                title="Tạo thư mục mới"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-200/80 hover:text-accent-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-accent-500"
              >
                <FolderPlus className="h-4 w-4" />
              </button>
            </div>

            {folders.length === 0 ? (
              !isCompact && (
                <div className="rounded-xl border border-dashed border-stone-300 px-3 py-4 text-center dark:border-zinc-700">
                  <p className="text-xs text-stone-500 dark:text-zinc-400">
                    Chưa có thư mục nào
                  </p>
                  <button
                    type="button"
                    onClick={onCreateFolder}
                    className="mt-2 text-xs font-semibold text-accent-600 hover:underline dark:text-accent-500"
                  >
                    + Tạo thư mục đầu tiên
                  </button>
                </div>
              )
            ) : (
              <div className="space-y-1">
                {folders.map((folder) => {
                  const isActive = activeFilter === folder.id;
                  const count = folderNoteCounts[folder.id] ?? 0;

                  return (
                    <div
                      key={folder.id}
                      className={`group relative flex min-h-[44px] items-center rounded-xl transition-all ${
                        isActive
                          ? 'bg-white text-stone-900 shadow-sm ring-1 ring-stone-200/90 dark:bg-zinc-800 dark:text-zinc-100 dark:ring-zinc-700'
                          : 'text-stone-700 hover:bg-stone-200/60 dark:text-zinc-300 dark:hover:bg-zinc-800/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelect(folder.id)}
                        title={`${folder.name} (${count} ghi chú)`}
                        className={`flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5 px-3 py-2 text-left text-sm font-medium ${
                          isCompact ? 'justify-center px-0' : ''
                        }`}
                      >
                        <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-base">
                          <span>{folder.icon}</span>
                          <span
                            className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-stone-100 dark:ring-zinc-900"
                            style={{ backgroundColor: folder.color }}
                          />
                        </span>
                        {!isCompact && (
                          <span className="truncate">{folder.name}</span>
                        )}
                      </button>

                      {!isCompact && (
                        <div className="flex items-center gap-0.5 pr-2">
                          <span className="px-1.5 text-xs font-semibold text-stone-400 group-hover:hidden dark:text-zinc-500">
                            {count}
                          </span>
                          <div className="hidden items-center gap-0.5 group-hover:flex">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onEditFolder(folder);
                              }}
                              title="Đổi tên / màu thư mục"
                              aria-label={`Sửa thư mục ${folder.name}`}
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-200 hover:text-stone-900 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteFolder(folder);
                              }}
                              title="Xóa thư mục"
                              aria-label={`Xóa thư mục ${folder.name}`}
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-rose-100 hover:text-rose-600 dark:text-zinc-400 dark:hover:bg-rose-950/70 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer cài đặt giao diện & Sao lưu / Khôi phục */}
        <div className="space-y-2 border-t border-stone-200/80 p-3 dark:border-zinc-800">
          {!isCompact && (
            <button
              type="button"
              onClick={onCreateFolder}
              className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 bg-white/70 px-3 py-2 text-xs font-semibold text-stone-700 transition-all hover:border-accent-500 hover:bg-accent-50/70 hover:text-accent-700 dark:border-zinc-700 dark:bg-zinc-900/60 dark:text-zinc-300 dark:hover:border-accent-500 dark:hover:bg-accent-500/10 dark:hover:text-accent-500"
            >
              <FolderPlus className="h-4 w-4" />
              <span>Thêm thư mục mới</span>
            </button>
          )}

          {canInstallApp && (
            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                onInstallApp();
              }}
              title="Cài đặt ứng dụng lên màn hình chính"
              className={`flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-accent-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-accent-700 active:scale-[0.98] ${
                isCompact ? 'px-0' : ''
              }`}
            >
              <Download className="h-4 w-4 shrink-0" />
              {!isCompact && <span>Cài đặt ứng dụng</span>}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onOpenBackupRestore();
            }}
            title="Sao lưu & Khôi phục (.json)"
            className={`flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-stone-200/80 bg-white px-3 py-2 text-xs font-medium text-stone-700 shadow-sm transition-colors hover:border-accent-500 hover:text-accent-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-accent-500 dark:hover:text-accent-500 ${
              isCompact ? 'px-0' : ''
            }`}
          >
            <Database className="h-4 w-4 shrink-0" />
            {!isCompact && <span>Sao lưu & Khôi phục</span>}
          </button>

          <ThemeSettingsMenu
            mode={themeMode}
            accent={accentColor}
            onToggleMode={onToggleThemeMode}
            onSelectAccent={onSelectAccent}
            collapsed={isCompact}
          />
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Thanh bên cố định trên Desktop (có thể thu gọn mượt mà) */}
      <aside
        className={`hidden shrink-0 border-r border-stone-200/80 transition-all duration-200 dark:border-zinc-800 lg:block ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Menu trượt (Drawer) trên Điện thoại / Tablet */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 animate-fade-in bg-black/45 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[82vw] flex-col shadow-2xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
