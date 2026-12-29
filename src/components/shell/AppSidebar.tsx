import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookMarked,
  Check,
  DatabaseBackup,
  Download,
  FolderPlus,
  Hash,
  Layers,
  Moon,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Pin,
  Sparkles,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import {
  ACCENT_OPTIONS,
  TAG_FILTER_PREFIX,
  type AccentColor,
  type ActiveFolderFilter,
  type Folder,
  type ThemeMode,
} from '../../types/notebook';
import {
  BACKDROP_VARIANTS,
  DRAWER_VARIANTS,
  EASE_SMOOTH,
  POPOVER_UP_VARIANTS,
  SPRING_TAB,
} from '../../utils/motionPresets';

export interface SidebarTagItem {
  name: string;
  count: number;
}

interface AppSidebarProps {
  folders: Folder[];
  tags: SidebarTagItem[];
  activeFilter: ActiveFolderFilter;
  totalNotesCount: number;
  pinnedNotesCount: number;
  aiChatCount: number;
  trashedNotesCount: number;
  isOnline: boolean;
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
  onToggleThemeMode: () => void;
  onSelectAccent: (accent: AccentColor) => void;
  onOpenBackupRestore: () => void;
  onInstallApp: () => void;
}

export function AppSidebar({
  folders,
  tags,
  activeFilter,
  totalNotesCount,
  pinnedNotesCount,
  aiChatCount,
  trashedNotesCount,
  isOnline,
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
  onToggleThemeMode,
  onSelectAccent,
  onOpenBackupRestore,
  onInstallApp,
}: AppSidebarProps) {
  const [themePopoverOpen, setThemePopoverOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!themePopoverOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setThemePopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [themePopoverOpen]);

  const handleChoose = (filter: ActiveFolderFilter) => {
    onSelectFilter(filter);
    onCloseMobile();
  };

  const renderSidebarBody = (isCompact: boolean, idScope: string) => {
    const primaryNavItems = [
      {
        id: 'all' as const,
        label: 'Tất cả ghi chú',
        count: totalNotesCount,
        icon: Layers,
        activeBg: 'bg-accent-600',
      },
      {
        id: 'pinned' as const,
        label: 'Yêu thích (Ghim)',
        count: pinnedNotesCount,
        icon: Pin,
        activeBg: 'bg-accent-600',
      },
      {
        id: 'ai-chat' as const,
        label: 'Trò chuyện với AI',
        count: aiChatCount,
        icon: Sparkles,
        activeBg: 'bg-accent-600',
      },
      {
        id: 'trash' as const,
        label: 'Thùng rác',
        count: trashedNotesCount,
        icon: Trash2,
        activeBg: 'bg-rose-600',
      },
    ];

    return (
      <div className="flex h-full flex-col bg-[#ece8df]/85 text-stone-800 dark:bg-[#121217] dark:text-zinc-200">
        {/* Đầu thanh bên: nhận diện thương hiệu + nút thu gọn */}
        <div
          className={`flex items-center border-b border-stone-200/80 px-3 py-3.5 dark:border-zinc-800/80 ${
            isCompact ? 'justify-center' : 'justify-between'
          }`}
        >
          {!isCompact && (
            <div className="flex min-w-0 items-center gap-2.5 pl-1">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-600 text-white shadow-sm">
                <BookMarked className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-[15px] font-extrabold tracking-tight text-stone-900 dark:text-zinc-50">
                  Sổ Tay Cá Nhân
                </h1>
                <p className="truncate text-[11px] font-medium text-stone-500 dark:text-zinc-400">
                  100% Ngoại tuyến • Riêng tư
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleCollapse}
            title={
              isCompact ? 'Mở rộng thanh thư mục' : 'Thu gọn thanh thư mục'
            }
            aria-label={
              isCompact ? 'Mở rộng thanh thư mục' : 'Thu gọn thanh thư mục'
            }
            className="t-press hidden h-10 w-10 items-center justify-center rounded-xl text-stone-600 hover:bg-stone-200/70 hover:text-stone-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 md:flex"
          >
            {isCompact ? (
              <PanelLeftOpen className="h-4.5 w-4.5" />
            ) : (
              <PanelLeftClose className="h-4.5 w-4.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Đóng thanh thư mục"
            className="t-press flex h-11 w-11 items-center justify-center rounded-xl text-stone-600 hover:bg-stone-200/70 dark:text-zinc-300 dark:hover:bg-zinc-800 md:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mục mặc định, danh sách thư mục và danh sách Thẻ (Tags) */}
        <div className="flex-1 overflow-y-auto px-2.5 py-3">
          <nav aria-label="Bộ lọc mặc định" className="space-y-1">
            {primaryNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleChoose(item.id)}
                  title={item.label}
                  className={`t-press relative flex min-h-[44px] w-full items-center rounded-2xl px-3 py-2 text-sm font-semibold ${
                    isCompact ? 'justify-center' : 'justify-between gap-2'
                  } ${
                    isActive
                      ? 'text-white'
                      : 'text-stone-700 hover:bg-stone-200/65 dark:text-zinc-300 dark:hover:bg-zinc-800/75'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId={`sidebar-primary-pill-${idScope}`}
                      transition={SPRING_TAB}
                      className={`absolute inset-0 rounded-2xl shadow-sm ${item.activeBg}`}
                    />
                  )}
                  <span className="relative z-10 flex min-w-0 items-center gap-2.5">
                    <Icon
                      className={`h-4.5 w-4.5 shrink-0 ${
                        !isActive && item.id === 'ai-chat'
                          ? 'text-accent-600 dark:text-accent-400'
                          : ''
                      }`}
                    />
                    {!isCompact && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </span>
                  {!isCompact && (
                    <span
                      className={`relative z-10 rounded-full px-2 py-0.5 text-xs font-bold ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : item.id === 'ai-chat'
                            ? !isOnline
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              : 'bg-accent-600/12 text-accent-700 dark:bg-accent-500/20 dark:text-accent-300'
                            : item.id === 'trash' && item.count > 0
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                              : 'bg-stone-200/80 text-stone-600 dark:bg-zinc-800 dark:text-zinc-400'
                      }`}
                    >
                      {item.id === 'ai-chat'
                        ? !isOnline
                          ? 'Offline'
                          : item.count > 0
                            ? item.count
                            : 'AI'
                        : item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Danh sách thư mục tùy chỉnh */}
          <div className="mt-5">
            {!isCompact ? (
              <div className="mb-2 flex items-center justify-between px-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                  Thư mục ({folders.length})
                </span>
                <button
                  type="button"
                  onClick={onCreateFolder}
                  className="t-press flex h-8 items-center gap-1 rounded-xl px-2 text-xs font-semibold text-accent-700 hover:bg-accent-100/80 dark:text-accent-400 dark:hover:bg-accent-500/15"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  <span>Thêm</span>
                </button>
              </div>
            ) : (
              <div className="mb-2 flex justify-center">
                <button
                  type="button"
                  onClick={onCreateFolder}
                  title="Tạo thư mục mới"
                  aria-label="Tạo thư mục mới"
                  className="t-press flex h-10 w-10 items-center justify-center rounded-xl text-accent-600 hover:bg-accent-100/70 dark:text-accent-400 dark:hover:bg-accent-500/15"
                >
                  <FolderPlus className="h-4.5 w-4.5" />
                </button>
              </div>
            )}

            <div className="space-y-1">
              {folders.map((folder) => {
                const isActive = activeFilter === folder.id;
                const count = folderNoteCounts[folder.id] ?? 0;

                return (
                  <div
                    key={folder.id}
                    className={`group relative flex items-center rounded-2xl transition ${
                      isActive
                        ? 'bg-white shadow-sm ring-1 ring-stone-200/90 dark:bg-zinc-800/90 dark:ring-zinc-700/80'
                        : 'hover:bg-stone-200/60 dark:hover:bg-zinc-800/60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleChoose(folder.id)}
                      title={`${folder.name} (${count})`}
                      className={`t-press flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5 px-3 py-2 text-left text-sm ${
                        isCompact ? 'justify-center px-0' : ''
                      }`}
                    >
                      <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-base">
                        {folder.icon}
                        <span
                          aria-hidden="true"
                          className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-[#ece8df] dark:ring-[#121217]"
                          style={{ backgroundColor: folder.color }}
                        />
                      </span>

                      {!isCompact && (
                        <>
                          <span
                            className={`flex-1 truncate font-medium ${
                              isActive
                                ? 'font-semibold text-stone-950 dark:text-zinc-50'
                                : 'text-stone-700 dark:text-zinc-300'
                            }`}
                          >
                            {folder.name}
                          </span>
                          <span className="rounded-full bg-stone-200/75 px-2 py-0.5 text-[11px] font-semibold text-stone-600 transition group-hover:opacity-0 dark:bg-zinc-800 dark:text-zinc-400">
                            {count}
                          </span>
                        </>
                      )}
                    </button>

                    {!isCompact && (
                      <div className="pointer-events-auto absolute right-1.5 flex items-center gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditFolder(folder);
                          }}
                          title="Sửa thư mục"
                          aria-label={`Sửa thư mục ${folder.name}`}
                          className="t-press flex h-8 w-8 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-200/80 hover:text-stone-900 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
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
                          className="t-press flex h-8 w-8 items-center justify-center rounded-xl text-stone-500 hover:bg-rose-100 hover:text-rose-600 dark:text-zinc-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}

              {!isCompact && folders.length === 0 && (
                <p className="rounded-2xl border border-dashed border-stone-300/80 px-3 py-4 text-center text-xs text-stone-500 dark:border-zinc-800 dark:text-zinc-400">
                  Chưa có thư mục nào. Nhấn <strong>Thêm</strong> để tạo ngăn sổ
                  mới.
                </p>
              )}
            </div>
          </div>

          {/* Khu vực danh sách Thẻ (Tags) */}
          {!isCompact && (
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between px-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                  <Hash className="h-3 w-3" />
                  Thẻ ({tags.length})
                </span>
              </div>

              {tags.length === 0 ? (
                <p className="px-2 text-xs text-stone-500 dark:text-zinc-500">
                  Gắn thẻ dưới tiêu đề ghi chú để lọc nhanh tại đây.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5 px-1">
                  {tags.map((tag) => {
                    const filterKey = `${TAG_FILTER_PREFIX}${tag.name}`;
                    const isActive = activeFilter === filterKey;
                    return (
                      <button
                        key={tag.name}
                        type="button"
                        onClick={() =>
                          handleChoose(isActive ? 'all' : filterKey)
                        }
                        className={`t-press inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                          isActive
                            ? 'bg-accent-600 text-white shadow-sm'
                            : 'bg-white/80 text-stone-700 ring-1 ring-stone-200/80 hover:bg-white hover:text-accent-700 dark:bg-zinc-800/80 dark:text-zinc-200 dark:ring-zinc-700/80 dark:hover:bg-zinc-800'
                        }`}
                      >
                        <span>#{tag.name}</span>
                        <span
                          className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                            isActive
                              ? 'bg-white/20 text-white'
                              : 'bg-stone-200/80 text-stone-600 dark:bg-zinc-700 dark:text-zinc-300'
                          }`}
                        >
                          {tag.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Chân thanh bên: PWA Install, Sao lưu JSON & Giao diện Sáng/Tối + 4 màu nhấn */}
        <div className="relative border-t border-stone-200/80 p-2.5 dark:border-zinc-800/80">
          {canInstallApp && (
            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                onInstallApp();
              }}
              title="Cài đặt ứng dụng"
              className={`t-press mb-1.5 flex min-h-[44px] w-full items-center gap-2.5 rounded-2xl bg-accent-600/12 px-3 py-2 text-sm font-semibold text-accent-700 hover:bg-accent-600/20 dark:bg-accent-500/15 dark:text-accent-300 dark:hover:bg-accent-500/25 ${
                isCompact ? 'justify-center px-0' : ''
              }`}
            >
              <Download className="h-4.5 w-4.5 shrink-0" />
              {!isCompact && (
                <span className="truncate">Cài đặt ứng dụng</span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onOpenBackupRestore();
            }}
            title="Cài đặt, Bảo mật & Sao lưu (.json)"
            className={`t-press mb-1.5 flex min-h-[44px] w-full items-center gap-2.5 rounded-2xl px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-200/70 dark:text-zinc-300 dark:hover:bg-zinc-800/75 ${
              isCompact ? 'justify-center px-0' : ''
            }`}
          >
            <DatabaseBackup className="h-4.5 w-4.5 shrink-0 text-stone-500 dark:text-zinc-400" />
            {!isCompact && (
              <span className="truncate">Cài đặt, Bảo mật &amp; Sao lưu</span>
            )}
          </button>

          <div ref={popoverRef} className="relative">
            <div
              className={`flex items-center gap-1.5 ${
                isCompact ? 'flex-col' : ''
              }`}
            >
              <button
                type="button"
                onClick={onToggleThemeMode}
                title={
                  themeMode === 'dark'
                    ? 'Chuyển sang chế độ Sáng'
                    : 'Chuyển sang chế độ Tối'
                }
                className={`t-press flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-stone-200/80 bg-white/75 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-white dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 ${
                  isCompact ? 'w-11 px-0' : 'flex-1'
                }`}
              >
                {themeMode === 'dark' ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4 text-indigo-600" />
                )}
                {!isCompact && (
                  <span>
                    {themeMode === 'dark' ? 'Chế độ Sáng' : 'Chế độ Tối'}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setThemePopoverOpen((prev) => !prev)}
                title="Đổi tông màu nhấn"
                aria-label="Đổi tông màu nhấn"
                aria-expanded={themePopoverOpen}
                className="t-press flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-stone-200/80 bg-white/75 text-accent-600 hover:bg-white dark:border-zinc-800 dark:bg-zinc-900 dark:text-accent-400 dark:hover:bg-zinc-800"
              >
                <Palette className="h-4.5 w-4.5" />
              </button>
            </div>

            <AnimatePresence>
              {themePopoverOpen && (
                <motion.div
                  variants={POPOVER_UP_VARIANTS}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="glass-popover absolute bottom-14 left-0 z-30 w-64 origin-bottom-left rounded-2xl p-3"
                >
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                    4 Tông màu nhấn
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {ACCENT_OPTIONS.map((opt) => {
                      const selected = accentColor === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            onSelectAccent(opt.id);
                            setThemePopoverOpen(false);
                          }}
                          className={`t-press flex min-h-[42px] items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs font-semibold ${
                            selected
                              ? 'bg-accent-50 text-accent-700 ring-1 ring-accent-500 dark:bg-accent-500/20 dark:text-accent-200'
                              : 'text-stone-700 hover:bg-stone-100 dark:text-zinc-200 dark:hover:bg-zinc-800'
                          }`}
                        >
                          <span
                            className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-white"
                            style={{ backgroundColor: opt.swatch }}
                          >
                            {selected && (
                              <Check className="h-2.5 w-2.5 stroke-[3]" />
                            )}
                          </span>
                          <span className="whitespace-nowrap">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Rail đóng/mở mượt bằng motion.aside */}
      <motion.aside
        aria-label="Thanh điều hướng thư mục"
        initial={false}
        animate={{ width: collapsed ? 74 : 256 }}
        transition={{ duration: 0.22, ease: EASE_SMOOTH }}
        className="hidden h-full shrink-0 overflow-hidden border-r border-stone-200/80 dark:border-zinc-800/80 md:block"
      >
        {renderSidebarBody(collapsed, 'desktop')}
      </motion.aside>

      {/* Mobile Slide Drawer đóng/mở mượt 2 chiều bằng AnimatePresence */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden">
            <motion.div
              variants={BACKDROP_VARIANTS}
              initial="initial"
              animate="animate"
              exit="exit"
              className="glass-backdrop fixed inset-0"
              onClick={onCloseMobile}
              aria-hidden="true"
            />
            <motion.aside
              variants={DRAWER_VARIANTS}
              initial="initial"
              animate="animate"
              exit="exit"
              className="relative z-10 h-full w-[290px] max-w-[85vw] shadow-2xl"
            >
              {renderSidebarBody(false, 'mobile')}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
