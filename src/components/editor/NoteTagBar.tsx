import { useMemo, useState, type KeyboardEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Hash, Plus, X } from 'lucide-react';
import { EASE_SMOOTH, POPOVER_VARIANTS } from '../../utils/motionPresets';

interface NoteTagBarProps {
  tags: string[];
  allExistingTags: string[];
  disabled?: boolean;
  onChangeTags: (nextTags: string[]) => void;
}

function normalizeTag(raw: string): string {
  return raw
    .trim()
    .replace(/^#+/, '')
    .replace(/\s+/g, '-')
    .slice(0, 32);
}

export function NoteTagBar({
  tags,
  allExistingTags,
  disabled = false,
  onChangeTags,
}: NoteTagBarProps) {
  const [draft, setDraft] = useState('');
  const [focused, setFocused] = useState(false);

  const suggestions = useMemo(() => {
    const existingLower = new Set(tags.map((t) => t.toLowerCase()));
    const q = draft.trim().replace(/^#+/, '').toLowerCase();
    return allExistingTags
      .filter((t) => !existingLower.has(t.toLowerCase()))
      .filter((t) => (!q ? true : t.toLowerCase().includes(q)))
      .slice(0, 5);
  }, [tags, allExistingTags, draft]);

  const commitTag = (raw: string) => {
    const cleaned = normalizeTag(raw);
    if (!cleaned) {
      setDraft('');
      return;
    }
    const alreadyExists = tags.some(
      (t) => t.toLowerCase() === cleaned.toLowerCase()
    );
    if (!alreadyExists) {
      onChangeTags([...tags, cleaned]);
    }
    setDraft('');
  };

  const removeTag = (target: string) => {
    onChangeTags(tags.filter((t) => t !== target));
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      commitTag(draft);
    } else if (e.key === 'Backspace' && !draft && tags.length > 0) {
      e.preventDefault();
      onChangeTags(tags.slice(0, -1));
    }
  };

  return (
    <div className="relative mt-3 flex flex-wrap items-center gap-1.5">
      <span
        className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-400 dark:text-zinc-500"
        aria-hidden="true"
      >
        <Hash className="h-3.5 w-3.5" />
      </span>

      <AnimatePresence initial={false}>
        {tags.map((tag) => (
          <motion.span
            key={tag}
            layout="position"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.88 }}
            transition={{ duration: 0.15, ease: EASE_SMOOTH }}
            className="inline-flex items-center gap-1 rounded-full bg-accent-50 px-2.5 py-1 text-xs font-semibold text-accent-700 ring-1 ring-accent-200/80 dark:bg-accent-500/15 dark:text-accent-300 dark:ring-accent-500/30"
          >
            <span>#{tag}</span>
            {!disabled && (
              <button
                type="button"
                onClick={() => removeTag(tag)}
                aria-label={`Xóa thẻ ${tag}`}
                className="flex h-4 w-4 items-center justify-center rounded-full text-accent-600/80 transition hover:bg-accent-200/80 hover:text-accent-900 dark:text-accent-300 dark:hover:bg-accent-500/30 dark:hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </motion.span>
        ))}
      </AnimatePresence>

      {!disabled && (
        <div className="relative flex items-center">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => setFocused(true)}
            onBlur={() => {
              window.setTimeout(() => setFocused(false), 140);
            }}
            placeholder={
              tags.length === 0 ? 'Thêm thẻ (nhấn Enter)...' : 'Thêm thẻ...'
            }
            aria-label="Thêm thẻ cho ghi chú"
            className="w-36 rounded-full border border-dashed border-stone-300/90 bg-transparent px-2.5 py-1 text-xs text-stone-700 outline-none transition placeholder:text-stone-400 focus:w-44 focus:border-accent-500 focus:bg-white/80 dark:border-zinc-700 dark:text-zinc-200 dark:placeholder:text-zinc-500 dark:focus:bg-zinc-900/80"
          />

          {draft.trim() && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                commitTag(draft);
              }}
              aria-label="Xác nhận thêm thẻ"
              className="t-press ml-1 flex h-6 w-6 items-center justify-center rounded-full bg-accent-600 text-white hover:bg-accent-700"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          )}

          <AnimatePresence>
            {focused && suggestions.length > 0 && (
              <motion.div
                variants={POPOVER_VARIANTS}
                initial="initial"
                animate="animate"
                exit="exit"
                className="glass-popover absolute left-0 top-8 z-30 flex min-w-[200px] origin-top-left flex-wrap gap-1 rounded-2xl p-2"
              >
                <span className="w-full px-1 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-stone-400 dark:text-zinc-500">
                  Thẻ gợi ý
                </span>
                {suggestions.map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      commitTag(sug);
                    }}
                    className="t-press rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-accent-100 hover:text-accent-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-accent-500/20 dark:hover:text-accent-200"
                  >
                    #{sug}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
