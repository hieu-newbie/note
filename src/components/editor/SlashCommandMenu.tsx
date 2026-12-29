import type { Editor } from '@tiptap/react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckSquare,
  Code2,
  Heading1,
  Heading2,
  Heading3,
  Quote,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { POPOVER_VARIANTS } from '../../utils/motionPresets';

export interface SlashCommandItem {
  id: string;
  label: string;
  description: string;
  keywords: string[];
  icon: ReactNode;
  run: (editor: Editor, range: { from: number; to: number }) => void;
}

export const SLASH_COMMANDS: SlashCommandItem[] = [
  {
    id: 'h1',
    label: 'Tiêu đề 1 (H1)',
    description: 'Tiêu đề mục chính cỡ lớn',
    keywords: ['h1', 'heading1', 'tieu de 1', 'tieude', 'lon'],
    icon: <Heading1 className="h-4 w-4" />,
    run: (editor, range) => {
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .setNode('heading', { level: 1 })
        .run();
    },
  },
  {
    id: 'h2',
    label: 'Tiêu đề 2 (H2)',
    description: 'Tiêu đề phân mục cỡ vừa',
    keywords: ['h2', 'heading2', 'tieu de 2', 'tieude', 'muc'],
    icon: <Heading2 className="h-4 w-4" />,
    run: (editor, range) => {
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .setNode('heading', { level: 2 })
        .run();
    },
  },
  {
    id: 'h3',
    label: 'Tiêu đề 3 (H3)',
    description: 'Tiêu đề đoạn nhỏ',
    keywords: ['h3', 'heading3', 'tieu de 3', 'tieude', 'nho'],
    icon: <Heading3 className="h-4 w-4" />,
    run: (editor, range) => {
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .setNode('heading', { level: 3 })
        .run();
    },
  },
  {
    id: 'checklist',
    label: 'Danh sách kiểm tra (Checklist)',
    description: 'Danh sách việc cần làm tích chọn được',
    keywords: ['checklist', 'todo', 'task', 'viec', 'kiem tra', 'danh sach'],
    icon: <CheckSquare className="h-4 w-4" />,
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).toggleTaskList().run();
    },
  },
  {
    id: 'quote',
    label: 'Trích dẫn (Quote)',
    description: 'Khối nhấn mạnh câu nói hoặc ghi chú nổi bật',
    keywords: ['quote', 'blockquote', 'trich dan', 'trich', 'nhan manh'],
    icon: <Quote className="h-4 w-4" />,
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).toggleBlockquote().run();
    },
  },
  {
    id: 'codeblock',
    label: 'Khối mã nguồn (Code Block)',
    description: 'Khung hiển thị mã nguồn có nút sao chép',
    keywords: ['code', 'codeblock', 'ma nguon', 'ma', 'lap trinh'],
    icon: <Code2 className="h-4 w-4" />,
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).toggleCodeBlock().run();
    },
  },
];

export function filterSlashCommands(query: string): SlashCommandItem[] {
  const normalized = query
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (!normalized) return SLASH_COMMANDS;

  return SLASH_COMMANDS.filter((item) => {
    const labelNorm = item.label
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    return (
      labelNorm.includes(normalized) ||
      item.keywords.some((kw) => kw.includes(normalized))
    );
  });
}

interface SlashCommandMenuProps {
  open: boolean;
  coords: { top: number; left: number };
  items: SlashCommandItem[];
  selectedIndex: number;
  onSelect: (item: SlashCommandItem) => void;
  onHoverIndex: (index: number) => void;
}

export function SlashCommandMenu({
  open,
  coords,
  items,
  selectedIndex,
  onSelect,
  onHoverIndex,
}: SlashCommandMenuProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="listbox"
          aria-label="Lệnh chèn nhanh (/)"
          variants={POPOVER_VARIANTS}
          initial="initial"
          animate="animate"
          exit="exit"
          style={{
            top: `${coords.top}px`,
            left: `${coords.left}px`,
          }}
          className="glass-popover fixed z-50 w-72 origin-top-left overflow-hidden rounded-2xl p-1.5 text-stone-900 dark:text-zinc-100"
        >
          <div className="flex items-center justify-between px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
            <span>Chèn khối nhanh (/)</span>
            <span>↑↓ Enter</span>
          </div>

          {items.length === 0 ? (
            <p className="px-3 py-3 text-center text-xs text-stone-500 dark:text-zinc-400">
              Không tìm thấy lệnh phù hợp
            </p>
          ) : (
            <div className="mt-0.5 space-y-0.5">
              {items.map((item, idx) => {
                const active = idx === selectedIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onSelect(item);
                    }}
                    onMouseEnter={() => onHoverIndex(idx)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition ${
                      active
                        ? 'bg-accent-600 text-white shadow-sm'
                        : 'text-stone-800 hover:bg-stone-100 dark:text-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-stone-100 text-accent-600 dark:bg-zinc-800 dark:text-accent-400'
                      }`}
                    >
                      {item.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold">{item.label}</p>
                      <p
                        className={`truncate text-[11px] ${
                          active
                            ? 'text-white/80'
                            : 'text-stone-500 dark:text-zinc-400'
                        }`}
                      >
                        {item.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
