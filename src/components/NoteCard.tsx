import { Image as ImageIcon, Pin } from 'lucide-react';
import { useAttachmentUrl } from '../hooks/useAttachmentUrl';
import type { Folder, Note, ViewMode } from '../types';
import { formatRelativeTime } from '../utils/format';

interface NoteCardProps {
  note: Note;
  folder?: Folder;
  selected: boolean;
  viewMode: ViewMode;
  onSelect: () => void;
}

export function NoteCard({
  note,
  folder,
  selected,
  viewMode,
  onSelect,
}: NoteCardProps) {
  const coverUrl = useAttachmentUrl(note.coverImageId);
  const displayTitle = note.title.trim() || 'Ghi chú chưa có tiêu đề';
  const excerpt =
    note.contentText.trim() || 'Chưa có nội dung — nhấn để bắt đầu viết...';

  if (viewMode === 'grid') {
    return (
      <button
        type="button"
        onClick={onSelect}
        className={`group flex flex-col overflow-hidden rounded-2xl border text-left transition-all duration-150 ${
          selected
            ? 'border-accent-500 bg-accent-50/50 shadow-md ring-2 ring-accent-500/20 dark:bg-accent-500/10'
            : 'border-stone-200/90 bg-white hover:-translate-y-0.5 hover:border-stone-300 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700'
        }`}
      >
        {/* Ảnh bìa / khu vực xem trước */}
        {coverUrl ? (
          <div className="relative h-28 w-full overflow-hidden bg-stone-100 dark:bg-zinc-800">
            <img
              src={coverUrl}
              alt={displayTitle}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            {note.isPinned && (
              <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-amber-300 backdrop-blur-sm">
                <Pin className="h-3.5 w-3.5 fill-current" />
              </span>
            )}
            {note.imageIds.length > 1 && (
              <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
                <ImageIcon className="h-3 w-3" />
                {note.imageIds.length}
              </span>
            )}
          </div>
        ) : (
          <div
            className="relative flex h-12 w-full items-center justify-between px-3.5"
            style={{
              backgroundColor: folder ? `${folder.color}18` : undefined,
            }}
          >
            <span className="text-lg">{folder ? folder.icon : '📝'}</span>
            {note.isPinned && (
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400">
                <Pin className="h-3.5 w-3.5 fill-current" />
              </span>
            )}
          </div>
        )}

        <div className="flex flex-1 flex-col p-3.5">
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-stone-900 dark:text-zinc-100">
            {displayTitle}
          </h3>
          <p className="mt-1.5 line-clamp-3 flex-1 text-xs leading-relaxed text-stone-500 dark:text-zinc-400">
            {excerpt}
          </p>

          <div className="mt-3 flex items-center justify-between gap-2 pt-2 text-[11px] text-stone-400 dark:text-zinc-500">
            <span className="truncate">{formatRelativeTime(note.updatedAt)}</span>
            {folder && (
              <span
                className="inline-flex max-w-[110px] items-center gap-1 truncate rounded-full px-2 py-0.5 font-medium"
                style={{
                  backgroundColor: `${folder.color}1c`,
                  color: folder.color,
                }}
              >
                <span className="truncate">{folder.name}</span>
              </span>
            )}
          </div>
        </div>
      </button>
    );
  }

  // Chế độ xem Danh sách gọn (List)
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-all duration-150 ${
        selected
          ? 'border-accent-500 bg-accent-50/70 shadow-sm ring-1 ring-accent-500/20 dark:bg-accent-500/15'
          : 'border-transparent bg-white/80 hover:border-stone-200 hover:bg-white dark:bg-zinc-900/60 dark:hover:border-zinc-800 dark:hover:bg-zinc-900'
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          {note.isPinned && (
            <Pin className="h-3.5 w-3.5 shrink-0 fill-amber-500 text-amber-500" />
          )}
          <h3 className="truncate text-sm font-semibold text-stone-900 dark:text-zinc-100">
            {displayTitle}
          </h3>
        </div>

        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-stone-500 dark:text-zinc-400">
          {excerpt}
        </p>

        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-stone-400 dark:text-zinc-500">
          <span>{formatRelativeTime(note.updatedAt)}</span>
          {folder && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium"
              style={{
                backgroundColor: `${folder.color}1a`,
                color: folder.color,
              }}
            >
              <span>{folder.icon}</span>
              <span className="max-w-[120px] truncate">{folder.name}</span>
            </span>
          )}
          {note.imageIds.length > 0 && (
            <span className="inline-flex items-center gap-1 text-stone-500 dark:text-zinc-400">
              <ImageIcon className="h-3 w-3" />
              {note.imageIds.length}
            </span>
          )}
        </div>
      </div>

      {coverUrl && (
        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-stone-200/80 bg-stone-100 dark:border-zinc-700 dark:bg-zinc-800">
          <img
            src={coverUrl}
            alt={displayTitle}
            className="h-full w-full object-cover"
          />
        </div>
      )}
    </button>
  );
}
