import { useEffect, useRef, useState } from 'react';
import { Check, Moon, Palette, Sun } from 'lucide-react';
import { ACCENT_OPTIONS, type AccentColor, type ThemeMode } from '../types';

interface ThemeSettingsMenuProps {
  mode: ThemeMode;
  accent: AccentColor;
  onToggleMode: () => void;
  onSelectAccent: (accent: AccentColor) => void;
  collapsed?: boolean;
}

export function ThemeSettingsMenu({
  mode,
  accent,
  onToggleMode,
  onSelectAccent,
  collapsed = false,
}: ThemeSettingsMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <div
        className={`flex items-center gap-1.5 ${
          collapsed ? 'flex-col' : 'justify-between'
        }`}
      >
        <button
          type="button"
          onClick={onToggleMode}
          title={
            mode === 'dark'
              ? 'Chuyển sang chế độ Sáng'
              : 'Chuyển sang chế độ Tối'
          }
          className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-stone-200/80 bg-white px-3 py-2 text-xs font-medium text-stone-700 shadow-sm transition-all hover:border-stone-300 hover:bg-stone-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-700 dark:hover:bg-zinc-800 ${
            collapsed ? 'w-11 px-0' : 'flex-1'
          }`}
        >
          {mode === 'dark' ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4 text-accent-600" />
          )}
          {!collapsed && (
            <span>{mode === 'dark' ? 'Chế độ Sáng' : 'Chế độ Tối'}</span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          title="Chọn tông màu nhấn"
          aria-expanded={open}
          className={`flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border transition-all ${
            open
              ? 'border-accent-500 bg-accent-50 text-accent-600 dark:bg-accent-500/15 dark:text-accent-500'
              : 'border-stone-200/80 bg-white text-stone-600 hover:border-stone-300 hover:bg-stone-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
          }`}
        >
          <Palette className="h-4 w-4" />
        </button>
      </div>

      {open && (
        <div
          className={`absolute bottom-full z-40 mb-2 w-56 animate-slide-up rounded-2xl border border-stone-200 bg-white p-3.5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900 ${
            collapsed ? 'left-0' : 'right-0'
          }`}
        >
          <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
            Tông màu nhấn
          </p>
          <div className="grid grid-cols-2 gap-2">
            {ACCENT_OPTIONS.map((option) => {
              const selected = accent === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onSelectAccent(option.id)}
                  className={`flex min-h-[40px] items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition-all ${
                    selected
                      ? 'border-accent-500 bg-accent-50 text-accent-700 dark:bg-accent-500/15 dark:text-zinc-100'
                      : 'border-stone-200 text-stone-700 hover:bg-stone-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  <span
                    className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full"
                    style={{ backgroundColor: option.swatch }}
                  >
                    {selected && <Check className="h-3 w-3 text-white" />}
                  </span>
                  <span className="truncate">{option.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
