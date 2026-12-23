import { useEffect, useState, type FormEvent } from 'react';
import { Check, X } from 'lucide-react';
import { FOLDER_COLORS, FOLDER_EMOJIS, type Folder } from '../types';

interface FolderModalProps {
  open: boolean;
  editingFolder: Folder | null;
  onClose: () => void;
  onSubmit: (data: { name: string; icon: string; color: string }) => Promise<void>;
}

export function FolderModal({
  open,
  editingFolder,
  onClose,
  onSubmit,
}: FolderModalProps) {
  const [name, setName] = useState('');
  const [icon, setIcon] = useState(FOLDER_EMOJIS[0]);
  const [color, setColor] = useState(FOLDER_COLORS[0].value);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingFolder) {
      setName(editingFolder.name);
      setIcon(editingFolder.icon);
      setColor(editingFolder.color);
    } else {
      setName('');
      setIcon(FOLDER_EMOJIS[0]);
      setColor(FOLDER_COLORS[0].value);
    }
    setError('');
  }, [open, editingFolder]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Vui lòng nhập tên thư mục.');
      return;
    }
    if (trimmed.length > 40) {
      setError('Tên thư mục tối đa 40 ký tự.');
      return;
    }

    try {
      setSubmitting(true);
      await onSubmit({ name: trimmed, icon, color });
      onClose();
    } catch {
      setError('Không thể lưu thư mục. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="folder-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md animate-slide-up rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2
            id="folder-modal-title"
            className="text-lg font-semibold text-stone-900 dark:text-zinc-100"
          >
            {editingFolder ? 'Chỉnh sửa thư mục' : 'Tạo thư mục mới'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ"
            className="rounded-lg p-1.5 text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Xem trước thẻ thư mục */}
        <div className="mt-4 flex items-center gap-3 rounded-xl border border-stone-200/80 bg-stone-50/80 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/60">
          <span
            className="flex h-9 w-9 items-center justify-center rounded-xl text-lg shadow-sm"
            style={{ backgroundColor: `${color}22`, border: `1px solid ${color}55` }}
          >
            {icon}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-stone-800 dark:text-zinc-100">
              {name.trim() || 'Tên thư mục của bạn'}
            </p>
            <p className="text-xs text-stone-500 dark:text-zinc-400">
              Xem trước nhãn thư mục
            </p>
          </div>
          <span
            className="h-3 w-3 rounded-full"
            style={{ backgroundColor: color }}
          />
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div>
            <label
              htmlFor="folder-name-input"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-zinc-400"
            >
              Tên thư mục
            </label>
            <input
              id="folder-name-input"
              type="text"
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ví dụ: Học tập, Du lịch, Công thức nấu ăn..."
              className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-accent-500 focus:outline-none focus:ring-2 focus:ring-accent-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
            {error && (
              <p className="mt-1.5 text-xs font-medium text-rose-500">{error}</p>
            )}
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
              Chọn biểu tượng
            </p>
            <div className="grid grid-cols-8 gap-1.5">
              {FOLDER_EMOJIS.map((emoji) => {
                const selected = icon === emoji;
                return (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setIcon(emoji)}
                    className={`flex h-10 w-full items-center justify-center rounded-xl text-lg transition-all ${
                      selected
                        ? 'scale-105 bg-accent-100 ring-2 ring-accent-500 dark:bg-accent-500/25'
                        : 'bg-stone-100/70 hover:bg-stone-200/70 dark:bg-zinc-800/70 dark:hover:bg-zinc-700/80'
                    }`}
                  >
                    {emoji}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
              Chọn màu nhãn
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              {FOLDER_COLORS.map((swatch) => {
                const selected = color === swatch.value;
                return (
                  <button
                    key={swatch.value}
                    type="button"
                    title={swatch.name}
                    aria-label={swatch.name}
                    onClick={() => setColor(swatch.value)}
                    className={`flex h-9 w-9 items-center justify-center rounded-full transition-transform hover:scale-110 ${
                      selected ? 'ring-2 ring-stone-900 ring-offset-2 dark:ring-white dark:ring-offset-zinc-900' : ''
                    }`}
                    style={{ backgroundColor: swatch.value }}
                  >
                    {selected && <Check className="h-4 w-4 text-white" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl border border-stone-200 px-4 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[42px] rounded-xl bg-accent-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-accent-700 active:scale-[0.98] disabled:opacity-60"
            >
              {submitting
                ? 'Đang lưu...'
                : editingFolder
                  ? 'Lưu thay đổi'
                  : 'Tạo thư mục'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
