import { motion } from 'framer-motion';
import {
  Image as ImageIcon,
  Lock,
  Paperclip,
  Pin,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useObjectUrl } from '../../hooks/useObjectUrl';
import type { Folder, Note, ViewMode } from '../../types/notebook';
import { formatRelativeTime } from '../../utils/formatters';
import { LAYOUT_TRANSITION } from '../../utils/motionPresets';

interface NoteListItemProps {
  note: Note;
  folder?: Folder;
  selected: boolean;
  viewMode: ViewMode;
  isTrashView?: boolean;
  onSelect: (noteId: string) => void;
  onRestore?: (note: Note) => void;
  onPermanentDelete?: (note: Note) => void;
}

export function NoteListItem({
  note,
  folder,
  selected,
  viewMode,
  isTrashView = false,
  onSelect,
  onRestore,
  onPermanentDelete,
}: NoteListItemProps) {
  const isLocked = Boolean(note.isLocked);
  // Tuyệt đối ẩn ảnh thumbnail khi ghi chú đang ở trạng thái khóa
  const { url: coverUrl } = useObjectUrl(isLocked ? null : note.coverImageId);

  const title =
    note.title.trim() || (isLocked ? 'Ghi chú đã khóa' : 'Ghi chú chưa có tiêu đề');
  const excerpt = isLocked
    ? 'Nội dung đã được mã hóa cục bộ (AES-256-GCM)'
    : note.contentText.trim() ||
      'Bắt đầu viết nội dung, chèn ảnh hoặc tài liệu...';
  const noteTags = Array.isArray(note.tags) ? note.tags : [];

  const trashActions = isTrashView && (
    <div
      className="mt-2.5 flex items-center gap-1.5 border-t border-stone-200/70 pt-2.5 dark:border-zinc-800"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => onRestore?.(note)}
        className="t-press flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-xl bg-emerald-600/12 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-600/20 dark:bg-emerald-500/20 dark:text-emerald-300"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        <span>Khôi phục</span>
      </button>
      <button
        type="button"
        onClick={() => onPermanentDelete?.(note)}
        className="t-press flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-xl bg-rose-600/12 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-600/20 dark:bg-rose-500/20 dark:text-rose-300"
      >
        <Trash2 className="h-3.5 w-3.5" />
        <span>Xóa vĩnh viễn</span>
      </button>
    </div>
  );

  if (viewMode === 'grid') {
    return (
      <motion.div
        layout="position"
        initial={{ opacity: 0, y: 6, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        transition={LAYOUT_TRANSITION}
        role="button"
        tabIndex={0}
        onClick={() => onSelect(note.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect(note.id);
          }
        }}
        className={`t-press group flex cursor-pointer flex-col overflow-hidden rounded-2xl border text-left transition ${
          selected
            ? 'border-accent-500 bg-white shadow-md ring-2 ring-accent-500/20 dark:border-accent-400 dark:bg-zinc-900'
            : 'border-stone-200/80 bg-white/90 hover:-translate-y-0.5 hover:border-stone-300 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900/80 dark:hover:border-zinc-700'
        }`}
      >
        <div className="relative h-28 w-full overflow-hidden bg-stone-100 dark:bg-zinc-800/80">
          {isLocked ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-amber-500/15 via-stone-200/50 to-accent-500/15 text-amber-700 dark:from-amber-500/20 dark:via-zinc-900 dark:to-accent-500/20 dark:text-amber-300">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/80 shadow-sm dark:bg-zinc-800/90">
                <Lock className="h-5 w-5" />
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider">
                Ghi chú đã khóa
              </span>
            </div>
          ) : coverUrl ? (
            <img
              src={coverUrl}
              alt={title}
              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
              loading="lazy"
            />
          ) : (
            <div
              className="flex h-full w-full items-center justify-center"
              style={{
                background: folder
                  ? `linear-gradient(135deg, ${folder.color}1e, ${folder.color}08)`
                  : 'linear-gradient(135deg, rgb(var(--accent-500) / 0.14), rgb(var(--accent-500) / 0.03))',
              }}
            >
              <span className="text-3xl opacity-80">{folder?.icon ?? '📝'}</span>
            </div>
          )}

          {!isTrashView && note.isPinned && (
            <span className="glass-hud absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full text-amber-300">
              <Pin className="h-3.5 w-3.5 fill-current" />
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col p-3">
          <h3 className="line-clamp-2 text-[13.5px] font-bold leading-snug text-stone-900 dark:text-zinc-100">
            {title}
          </h3>
          <p className="mt-1.5 line-clamp-2 flex-1 text-xs leading-relaxed text-stone-500 dark:text-zinc-400">
            {isLocked ? (
              <span className="inline-flex items-center gap-1 italic text-amber-700 dark:text-amber-300/90">
                <Lock className="h-3 w-3 shrink-0" />
                {excerpt}
              </span>
            ) : (
              excerpt
            )}
          </p>

          {noteTags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {noteTags.slice(0, 2).map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-accent-50 px-2 py-0.5 text-[10px] font-semibold text-accent-700 dark:bg-accent-500/15 dark:text-accent-300"
                >
                  #{tag}
                </span>
              ))}
              {noteTags.length > 2 && (
                <span className="rounded-full bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-500 dark:bg-zinc-800 dark:text-zinc-400">
                  +{noteTags.length - 2}
                </span>
              )}
            </div>
          )}

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-stone-100 pt-2 text-[11px] text-stone-500 dark:border-zinc-800/80 dark:text-zinc-400">
            <span className="truncate">
              {isTrashView && note.deletedAt
                ? `Đã xóa ${formatRelativeTime(note.deletedAt)}`
                : formatRelativeTime(note.updatedAt)}
            </span>
            {!isLocked && (
              <div className="flex shrink-0 items-center gap-1.5">
                {note.imageIds.length > 0 && (
                  <span className="inline-flex items-center gap-0.5">
                    <ImageIcon className="h-3 w-3" />
                    {note.imageIds.length}
                  </span>
                )}
                {note.attachmentIds.length > 0 && (
                  <span className="inline-flex items-center gap-0.5">
                    <Paperclip className="h-3 w-3" />
                    {note.attachmentIds.length}
                  </span>
                )}
              </div>
            )}
          </div>

          {trashActions}
        </div>
      </motion.div>
    );
  }

  // Chế độ Danh sách gọn (List)
  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={LAYOUT_TRANSITION}
      role="button"
      tabIndex={0}
      onClick={() => onSelect(note.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(note.id);
        }
      }}
      className={`t-press group relative flex w-full cursor-pointer flex-col rounded-2xl border p-3.5 text-left transition ${
        selected
          ? 'border-accent-500/80 bg-white shadow-sm ring-1 ring-accent-500/25 dark:border-accent-400/70 dark:bg-zinc-900'
          : 'border-transparent bg-white/65 hover:border-stone-200/90 hover:bg-white dark:bg-zinc-900/45 dark:hover:border-zinc-800 dark:hover:bg-zinc-900/85'
      }`}
    >
      {selected && (
        <span
          aria-hidden="true"
          className="absolute inset-y-3 left-1 w-1 rounded-full bg-accent-600 dark:bg-accent-400"
        />
      )}

      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 pl-1">
          <div className="flex items-start justify-between gap-2">
            <h3
              className={`flex min-w-0 items-center gap-1.5 text-sm font-bold ${
                selected
                  ? 'text-accent-700 dark:text-accent-300'
                  : 'text-stone-900 dark:text-zinc-100'
              }`}
            >
              {isLocked && (
                <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              )}
              <span className="truncate">{title}</span>
            </h3>
            {!isTrashView && note.isPinned && (
              <Pin className="mt-0.5 h-3.5 w-3.5 shrink-0 fill-amber-500 text-amber-500" />
            )}
          </div>

          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-stone-500 dark:text-zinc-400">
            {isLocked ? (
              <span className="inline-flex items-center gap-1 italic text-amber-700 dark:text-amber-300/90">
                Ghi chú đã khóa • Nội dung được mã hóa cục bộ
              </span>
            ) : (
              excerpt
            )}
          </p>

          {noteTags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {noteTags.slice(0, 3).map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-accent-50 px-2 py-0.5 text-[10px] font-semibold text-accent-700 dark:bg-accent-500/15 dark:text-accent-300"
                >
                  #{tag}
                </span>
              ))}
              {noteTags.length > 3 && (
                <span className="rounded-full bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-500 dark:bg-zinc-800 dark:text-zinc-400">
                  +{noteTags.length - 3}
                </span>
              )}
            </div>
          )}

          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-stone-500 dark:text-zinc-400">
            <span className="font-medium">
              {isTrashView && note.deletedAt
                ? `Đã xóa ${formatRelativeTime(note.deletedAt)}`
                : formatRelativeTime(note.updatedAt)}
            </span>
            {folder && (
              <span className="inline-flex max-w-[140px] items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 font-medium text-stone-700 dark:bg-zinc-800 dark:text-zinc-300">
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: folder.color }}
                />
                <span className="truncate">{folder.name}</span>
              </span>
            )}
            {isLocked ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/90 px-2 py-0.5 font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                <Lock className="h-2.5 w-2.5" />
                Đã khóa
              </span>
            ) : (
              <>
                {note.imageIds.length > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-stone-500 dark:text-zinc-400">
                    <ImageIcon className="h-3 w-3" />
                    {note.imageIds.length}
                  </span>
                )}
                {note.attachmentIds.length > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-stone-500 dark:text-zinc-400">
                    <Paperclip className="h-3 w-3" />
                    {note.attachmentIds.length}
                  </span>
                )}
              </>
            )}
          </div>
        </div>

        {!isLocked && coverUrl && (
          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-stone-200/70 bg-stone-100 dark:border-zinc-800 dark:bg-zinc-800">
            <img
              src={coverUrl}
              alt=""
              className="h-full w-full object-cover"
              loading="lazy"
            />
          </div>
        )}
      </div>

      {trashActions}
    </motion.div>
  );
}
