import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, FolderPlus, PencilLine, X } from 'lucide-react';
import {
  FOLDER_COLORS,
  FOLDER_EMOJIS,
  type Folder,
} from '../../types/notebook';
import { BACKDROP_VARIANTS, MODAL_VARIANTS } from '../../utils/motionPresets';

interface FolderEditorModalProps {
  open: boolean;
  editingFolder: Folder | null;
  onClose: () => void;
  onSubmit: (data: {
    name: string;
    icon: string;
    color: string;
  }) => Promise<void>;
}

export function FolderEditorModal({
  open,
  editingFolder,
  onClose,
  onSubmit,
}: FolderEditorModalProps) {
  const [name, setName] = useState('');
  const [icon, setIcon] = useState(FOLDER_EMOJIS[0]);
  const [color, setColor] = useState(FOLDER_COLORS[0].value);
  const [saving, setSaving] = useState(false);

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
  }, [open, editingFolder]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    try {
      await onSubmit({ name: trimmed, icon, color });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="folder-modal-title"
          variants={BACKDROP_VARIANTS}
          initial="initial"
          animate="animate"
          exit="exit"
          className="glass-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
          onClick={onClose}
        >
          <motion.div
            variants={MODAL_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            className="glass-modal w-full max-w-md rounded-3xl p-6 text-stone-900 dark:text-zinc-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-2xl text-white shadow-sm transition-colors"
                  style={{ backgroundColor: color }}
                >
                  {editingFolder ? (
                    <PencilLine className="h-5 w-5" />
                  ) : (
                    <FolderPlus className="h-5 w-5" />
                  )}
                </span>
                <div>
                  <h2 id="folder-modal-title" className="text-base font-bold">
                    {editingFolder ? 'Chỉnh sửa thư mục' : 'Tạo thư mục mới'}
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-zinc-400">
                    Chọn biểu tượng và màu nhãn để phân loại sổ tay
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng"
                className="t-press flex h-10 w-10 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-200/70 dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex items-center gap-3 rounded-2xl border border-stone-200/80 bg-stone-50/90 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900/70">
              <span
                className="flex h-9 w-9 items-center justify-center rounded-xl text-lg shadow-inner transition-colors"
                style={{ backgroundColor: `${color}22` }}
              >
                {icon}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">
                  {name.trim() || 'Tên thư mục của bạn'}
                </p>
                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-stone-500 dark:text-zinc-400">
                  <span
                    className="h-2 w-2 rounded-full transition-colors"
                    style={{ backgroundColor: color }}
                  />
                  <span>Xem trước hiển thị trên thanh thư mục</span>
                </div>
              </div>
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
                  maxLength={48}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ví dụ: Học tập, Du lịch, Kế hoạch tuần..."
                  className="min-h-[44px] w-full rounded-2xl border border-stone-200 bg-white px-4 py-2.5 text-sm text-stone-900 outline-none transition focus:border-accent-500 focus:ring-2 focus:ring-accent-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                  Biểu tượng ({FOLDER_EMOJIS.length} lựa chọn)
                </p>
                <div className="grid grid-cols-8 gap-1.5">
                  {FOLDER_EMOJIS.map((emoji) => {
                    const selected = icon === emoji;
                    return (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => setIcon(emoji)}
                        className={`t-press flex h-10 w-full items-center justify-center rounded-xl text-lg ${
                          selected
                            ? 'bg-accent-100 ring-2 ring-accent-500 dark:bg-accent-500/25'
                            : 'bg-stone-100/80 hover:bg-stone-200/80 dark:bg-zinc-800/80 dark:hover:bg-zinc-700'
                        }`}
                        aria-label={`Chọn biểu tượng ${emoji}`}
                        aria-pressed={selected}
                      >
                        {emoji}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                  Màu nhãn ({FOLDER_COLORS.length} màu)
                </p>
                <div className="flex flex-wrap gap-2.5">
                  {FOLDER_COLORS.map((swatch) => {
                    const selected = color === swatch.value;
                    return (
                      <button
                        key={swatch.value}
                        type="button"
                        onClick={() => setColor(swatch.value)}
                        title={swatch.name}
                        aria-label={swatch.name}
                        aria-pressed={selected}
                        className={`t-press flex h-9 w-9 items-center justify-center rounded-full text-white transition ${
                          selected
                            ? 'scale-110 ring-2 ring-stone-900 ring-offset-2 ring-offset-white dark:ring-white dark:ring-offset-zinc-900'
                            : 'hover:scale-105'
                        }`}
                        style={{ backgroundColor: swatch.value }}
                      >
                        {selected && <Check className="h-4 w-4 stroke-[3]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="t-press min-h-[44px] rounded-2xl border border-stone-200 bg-white px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={!name.trim() || saving}
                  className="t-press min-h-[44px] rounded-2xl bg-accent-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving
                    ? 'Đang lưu...'
                    : editingFolder
                      ? 'Lưu thay đổi'
                      : 'Tạo thư mục'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
