import { useEffect, useRef, useState } from 'react';
import type { Editor } from '@tiptap/react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  CheckSquare,
  Code2,
  Columns,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Minus,
  Palette,
  Paperclip,
  Quote,
  Rows,
  Strikethrough,
  Table as TableIcon,
  Trash2,
  Underline as UnderlineIcon,
} from 'lucide-react';
import {
  HIGHLIGHT_SWATCHES,
  TEXT_COLOR_SWATCHES,
} from '../../types/notebook';
import { EASE_SMOOTH, POPOVER_VARIANTS } from '../../utils/motionPresets';

interface RichToolbarProps {
  editor: Editor | null;
  onTriggerImageUpload: () => void;
  onTriggerFileUpload: () => void;
}

interface ToolbarBtnProps {
  active?: boolean;
  disabled?: boolean;
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}

function ToolbarBtn({
  active,
  disabled,
  label,
  onClick,
  children,
}: ToolbarBtnProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`t-press flex h-[42px] min-w-[42px] shrink-0 items-center justify-center rounded-xl px-1.5 text-xs font-semibold transition md:h-8 md:min-w-[26px] md:rounded-lg md:px-1 ${
        active
          ? 'bg-accent-600 text-white shadow-sm'
          : 'text-stone-700 hover:bg-stone-200/75 hover:text-stone-950 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:hover:text-white'
      } disabled:opacity-40`}
    >
      {children}
    </button>
  );
}

export function RichToolbar({
  editor,
  onTriggerImageUpload,
  onTriggerFileUpload,
}: RichToolbarProps) {
  const [openMenu, setOpenMenu] = useState<'color' | 'highlight' | null>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [openMenu]);

  if (!editor) return null;

  const isInTable = editor.isActive('table');
  const currentColor =
    (editor.getAttributes('textStyle').color as string | undefined) || '';

  return (
    <div
      ref={menuContainerRef}
      className="sticky top-0 z-20 px-3 pt-2.5 sm:px-5"
    >
      <div className="glass-dock mx-auto max-w-4xl rounded-2xl px-2 py-1.5">
        {/* Gom gọn khoảng cách trên desktop để nút Ảnh & Đính kèm luôn nằm gọn hàng 1 */}
        <div className="flex flex-wrap items-center gap-0.5 md:gap-[2px] lg:flex-nowrap">
          {/* Tiêu đề H1 / H2 / H3 */}
          <ToolbarBtn
            label="Tiêu đề 1 (H1)"
            active={editor.isActive('heading', { level: 1 })}
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 1 }).run()
            }
          >
            <Heading1 className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn
            label="Tiêu đề 2 (H2)"
            active={editor.isActive('heading', { level: 2 })}
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 2 }).run()
            }
          >
            <Heading2 className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn
            label="Tiêu đề 3 (H3)"
            active={editor.isActive('heading', { level: 3 })}
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 3 }).run()
            }
          >
            <Heading3 className="h-3.5 w-3.5" />
          </ToolbarBtn>

          <span className="mx-0.5 h-4 w-px shrink-0 bg-stone-300/70 dark:bg-zinc-700" />

          {/* Định dạng chữ cơ bản */}
          <ToolbarBtn
            label="Chữ đậm (Ctrl+B)"
            active={editor.isActive('bold')}
            onClick={() => editor.chain().focus().toggleBold().run()}
          >
            <Bold className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn
            label="Chữ nghiêng (Ctrl+I)"
            active={editor.isActive('italic')}
            onClick={() => editor.chain().focus().toggleItalic().run()}
          >
            <Italic className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn
            label="Gạch chân (Ctrl+U)"
            active={editor.isActive('underline')}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
          >
            <UnderlineIcon className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn
            label="Gạch ngang chữ"
            active={editor.isActive('strike')}
            onClick={() => editor.chain().focus().toggleStrike().run()}
          >
            <Strikethrough className="h-3.5 w-3.5" />
          </ToolbarBtn>

          {/* Màu chữ */}
          <div className="relative">
            <ToolbarBtn
              label="Màu chữ"
              active={openMenu === 'color' || Boolean(currentColor)}
              onClick={() =>
                setOpenMenu((prev) => (prev === 'color' ? null : 'color'))
              }
            >
              <div className="flex flex-col items-center">
                <Palette className="h-3.5 w-3.5" />
                <span
                  className="mt-0.5 h-0.5 w-3.5 rounded-full"
                  style={{
                    backgroundColor: currentColor || 'currentColor',
                  }}
                />
              </div>
            </ToolbarBtn>

            <AnimatePresence>
              {openMenu === 'color' && (
                <motion.div
                  variants={POPOVER_VARIANTS}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="glass-popover absolute left-0 top-10 z-30 w-48 origin-top-left rounded-2xl p-2.5"
                >
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                    Màu chữ
                  </p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {TEXT_COLOR_SWATCHES.map((swatch) => (
                      <button
                        key={swatch.label}
                        type="button"
                        title={swatch.label}
                        onClick={() => {
                          if (!swatch.value) {
                            editor.chain().focus().unsetColor().run();
                          } else {
                            editor.chain().focus().setColor(swatch.value).run();
                          }
                          setOpenMenu(null);
                        }}
                        className="t-press flex h-8 w-full items-center justify-center rounded-xl border border-stone-200 hover:scale-105 dark:border-zinc-700"
                        style={{
                          backgroundColor: swatch.value || 'transparent',
                        }}
                      >
                        {!swatch.value && (
                          <span className="text-[10px] font-bold text-stone-600 dark:text-zinc-300">
                            A
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Tô sáng */}
          <div className="relative">
            <ToolbarBtn
              label="Tô sáng chữ"
              active={openMenu === 'highlight' || editor.isActive('highlight')}
              onClick={() =>
                setOpenMenu((prev) =>
                  prev === 'highlight' ? null : 'highlight'
                )
              }
            >
              <Highlighter className="h-3.5 w-3.5" />
            </ToolbarBtn>

            <AnimatePresence>
              {openMenu === 'highlight' && (
                <motion.div
                  variants={POPOVER_VARIANTS}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="glass-popover absolute left-0 top-10 z-30 w-48 origin-top-left rounded-2xl p-2.5"
                >
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                    Màu tô sáng
                  </p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {HIGHLIGHT_SWATCHES.map((swatch) => (
                      <button
                        key={swatch.label}
                        type="button"
                        title={swatch.label}
                        onClick={() => {
                          if (!swatch.value) {
                            editor.chain().focus().unsetHighlight().run();
                          } else {
                            editor
                              .chain()
                              .focus()
                              .toggleHighlight({ color: swatch.value })
                              .run();
                          }
                          setOpenMenu(null);
                        }}
                        className="t-press flex h-8 w-full items-center justify-center rounded-xl border border-stone-200 hover:scale-105 dark:border-zinc-700"
                        style={{
                          backgroundColor: swatch.value || 'transparent',
                        }}
                      >
                        {!swatch.value && (
                          <span className="text-[10px] font-bold text-stone-600 dark:text-zinc-300">
                            Tắt
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <span className="mx-0.5 h-4 w-px shrink-0 bg-stone-300/70 dark:bg-zinc-700" />

          {/* Căn lề */}
          <ToolbarBtn
            label="Căn trái"
            active={editor.isActive({ textAlign: 'left' })}
            onClick={() => editor.chain().focus().setTextAlign('left').run()}
          >
            <AlignLeft className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn
            label="Căn giữa"
            active={editor.isActive({ textAlign: 'center' })}
            onClick={() => editor.chain().focus().setTextAlign('center').run()}
          >
            <AlignCenter className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn
            label="Căn phải"
            active={editor.isActive({ textAlign: 'right' })}
            onClick={() => editor.chain().focus().setTextAlign('right').run()}
          >
            <AlignRight className="h-3.5 w-3.5" />
          </ToolbarBtn>

          <span className="mx-0.5 h-4 w-px shrink-0 bg-stone-300/70 dark:bg-zinc-700" />

          {/* Danh sách & Checklist */}
          <ToolbarBtn
            label="Danh sách chấm tròn"
            active={editor.isActive('bulletList')}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
          >
            <List className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn
            label="Danh sách đánh số"
            active={editor.isActive('orderedList')}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
          >
            <ListOrdered className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn
            label="Danh sách việc cần làm (Checklist)"
            active={editor.isActive('taskList')}
            onClick={() => editor.chain().focus().toggleTaskList().run()}
          >
            <CheckSquare className="h-3.5 w-3.5" />
          </ToolbarBtn>

          <span className="mx-0.5 h-4 w-px shrink-0 bg-stone-300/70 dark:bg-zinc-700" />

          {/* Trích dẫn, Khối mã, Bảng 3x3, Đường kẻ ngang */}
          <ToolbarBtn
            label="Trích dẫn"
            active={editor.isActive('blockquote')}
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
          >
            <Quote className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn
            label="Khối mã nguồn (Code Block)"
            active={editor.isActive('codeBlock')}
            onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          >
            <Code2 className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn
            label="Chèn bảng 3×3"
            active={isInTable}
            onClick={() =>
              editor
                .chain()
                .focus()
                .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
                .run()
            }
          >
            <TableIcon className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn
            label="Đường kẻ ngang"
            onClick={() => editor.chain().focus().setHorizontalRule().run()}
          >
            <Minus className="h-3.5 w-3.5" />
          </ToolbarBtn>

          {/* Nhóm Chèn ảnh & Đính kèm giữ gọn trên cùng 1 hàng ở desktop */}
          <div className="ml-auto flex shrink-0 items-center gap-1 pl-0.5">
            <button
              type="button"
              onClick={onTriggerImageUpload}
              title="Chèn nhiều hình ảnh vào trang"
              aria-label="Chèn ảnh"
              className="t-press flex h-[42px] shrink-0 items-center gap-1 rounded-xl bg-accent-600/12 px-2.5 text-xs font-bold text-accent-700 hover:bg-accent-600/20 dark:bg-accent-500/20 dark:text-accent-300 dark:hover:bg-accent-500/30 md:h-8 md:rounded-lg md:px-1.5 2xl:px-2"
            >
              <ImagePlus className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden whitespace-nowrap 2xl:inline">Ảnh</span>
            </button>

            <button
              type="button"
              onClick={onTriggerFileUpload}
              title="Đính kèm tài liệu PDF / DOCX"
              aria-label="Đính kèm tệp PDF hoặc DOCX"
              className="t-press flex h-[42px] shrink-0 items-center gap-1 rounded-xl border border-stone-200/90 bg-white/90 px-2.5 text-xs font-bold text-stone-700 hover:border-accent-400 hover:text-accent-700 dark:border-zinc-700 dark:bg-zinc-800/90 dark:text-zinc-200 dark:hover:border-accent-500 md:h-8 md:rounded-lg md:px-2"
            >
              <Paperclip className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden whitespace-nowrap lg:inline">
                Đính kèm
              </span>
            </button>
          </div>
        </div>

        {/* Thanh phụ thao tác Bảng đóng/mở mượt */}
        <AnimatePresence initial={false}>
          {isInTable && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.16, ease: EASE_SMOOTH }}
              className="overflow-hidden"
            >
              <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-stone-200/80 pt-2 text-[11px] font-semibold dark:border-zinc-800">
                <span className="mr-1 inline-flex items-center gap-1 text-stone-500 dark:text-zinc-400">
                  <TableIcon className="h-3.5 w-3.5" />
                  Bảng:
                </span>
                <button
                  type="button"
                  onClick={() => editor.chain().focus().addRowAfter().run()}
                  className="t-press inline-flex items-center gap-1 rounded-lg bg-stone-200/70 px-2.5 py-1 text-stone-800 hover:bg-stone-300/80 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <Rows className="h-3 w-3" />
                  + Hàng
                </button>
                <button
                  type="button"
                  onClick={() => editor.chain().focus().deleteRow().run()}
                  className="t-press rounded-lg bg-stone-200/70 px-2.5 py-1 text-stone-800 hover:bg-stone-300/80 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  − Xóa hàng
                </button>
                <button
                  type="button"
                  onClick={() => editor.chain().focus().addColumnAfter().run()}
                  className="t-press inline-flex items-center gap-1 rounded-lg bg-stone-200/70 px-2.5 py-1 text-stone-800 hover:bg-stone-300/80 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <Columns className="h-3 w-3" />
                  + Cột
                </button>
                <button
                  type="button"
                  onClick={() => editor.chain().focus().deleteColumn().run()}
                  className="t-press rounded-lg bg-stone-200/70 px-2.5 py-1 text-stone-800 hover:bg-stone-300/80 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  − Xóa cột
                </button>
                <button
                  type="button"
                  onClick={() => editor.chain().focus().deleteTable().run()}
                  className="t-press ml-auto inline-flex items-center gap-1 rounded-lg bg-rose-100 px-2.5 py-1 text-rose-700 hover:bg-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:hover:bg-rose-900/60"
                >
                  <Trash2 className="h-3 w-3" />
                  Xóa bảng
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
