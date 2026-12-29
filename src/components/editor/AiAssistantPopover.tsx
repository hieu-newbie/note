import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  CheckSquare,
  CornerDownLeft,
  FilePlus2,
  ListTree,
  Loader2,
  PenLine,
  Replace,
  Send,
  Settings,
  Sparkles,
  Wand2,
  WifiOff,
  X,
} from 'lucide-react';
import {
  aiOutputToSafeTiptapHtml,
  runGeminiNoteTask,
  type AiTaskType,
} from '../../utils/ai';
import { EASE_SMOOTH, POPOVER_VARIANTS } from '../../utils/motionPresets';

export interface AiSelectionSnapshot {
  from: number;
  to: number;
  text: string;
}

interface AiAssistantPopoverProps {
  open: boolean;
  isOnline: boolean;
  apiKey: string;
  model: string;
  hasApiKey: boolean;
  isEncryptedNote: boolean;
  noteTitle: string;
  fullText: string;
  selection: AiSelectionSnapshot | null;
  onInsertAtEnd: (safeHtml: string) => void;
  onReplaceContent: (
    safeHtml: string,
    selectionRange: { from: number; to: number } | null
  ) => void;
  onOpenAiSettings: () => void;
  onClose: () => void;
}

const PRESET_TASKS: {
  id: Exclude<AiTaskType, 'custom'>;
  label: string;
  description: string;
  icon: typeof ListTree;
}[] = [
  {
    id: 'summarize',
    label: 'Tóm tắt ghi chú',
    description: 'Chắt lọc ý chính thành các gạch đầu dòng ngắn gọn',
    icon: ListTree,
  },
  {
    id: 'polish',
    label: 'Sửa lỗi chính tả & làm mượt câu chữ',
    description: 'Chỉnh ngữ pháp, diễn đạt trôi chảy hơn nhưng giữ ý gốc',
    icon: Wand2,
  },
  {
    id: 'continue',
    label: 'Viết tiếp ý tưởng',
    description: 'Mở rộng nội dung nối liền mạch từ đoạn đang có',
    icon: PenLine,
  },
  {
    id: 'checklist',
    label: 'Tạo danh sách công việc (Checklist)',
    description: 'Chuyển nội dung thành các đầu việc tích chọn được',
    icon: CheckSquare,
  },
];

export function AiAssistantPopover({
  open,
  isOnline,
  apiKey,
  model,
  hasApiKey,
  isEncryptedNote,
  noteTitle,
  fullText,
  selection,
  onInsertAtEnd,
  onReplaceContent,
  onOpenAiSettings,
  onClose,
}: AiAssistantPopoverProps) {
  const [customPrompt, setCustomPrompt] = useState('');
  const [useSelection, setUseSelection] = useState(true);
  const [loading, setLoading] = useState(false);
  const [activeTaskLabel, setActiveTaskLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [resultRaw, setResultRaw] = useState<string | null>(null);
  const [resultHtml, setResultHtml] = useState<string | null>(null);
  const [resultScopeRange, setResultScopeRange] = useState<{
    from: number;
    to: number;
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const hasValidSelection = Boolean(selection && selection.text.trim().length > 0);
  const effectiveUseSelection = hasValidSelection && useSelection;

  // Reset sạch khi đóng popover
  useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      abortRef.current = null;
      setLoading(false);
      setError(null);
      setResultRaw(null);
      setResultHtml(null);
      setResultScopeRange(null);
      setCustomPrompt('');
      setUseSelection(true);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        abortRef.current?.abort();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const executeTask = async (
    task: AiTaskType,
    label: string,
    promptText?: string
  ) => {
    if (!isOnline) {
      setError('Cần kết nối mạng để dùng AI.');
      return;
    }
    if (!hasApiKey) {
      setError(
        'Bạn chưa cấu hình Gemini API Key. Nhấn "Mở Cài đặt AI" để nhập khóa.'
      );
      return;
    }

    const targetText = effectiveUseSelection
      ? selection!.text
      : fullText;
    const targetRange = effectiveUseSelection
      ? { from: selection!.from, to: selection!.to }
      : null;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setActiveTaskLabel(label);
    setError(null);
    setResultRaw(null);
    setResultHtml(null);
    setResultScopeRange(targetRange);

    try {
      const output = await runGeminiNoteTask({
        apiKey,
        model,
        task,
        content: targetText,
        noteTitle,
        customPrompt: promptText,
        hasSelection: effectiveUseSelection,
        signal: controller.signal,
      });

      const safeHtml = aiOutputToSafeTiptapHtml(output, task);
      setResultRaw(output);
      setResultHtml(safeHtml);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Không thể kết nối tới Google Gemini. Vui lòng thử lại.'
      );
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setLoading(false);
    }
  };

  const handleCustomSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = customPrompt.trim();
    if (!trimmed || loading) return;
    void executeTask('custom', `Yêu cầu: "${trimmed.slice(0, 32)}"`, trimmed);
  };

  const handleCancelGeneration = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    setResultRaw(null);
    setResultHtml(null);
    setError(null);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-label="Trợ lý AI Gemini"
          variants={POPOVER_VARIANTS}
          initial="initial"
          animate="animate"
          exit="exit"
          className="glass-popover absolute right-0 top-12 z-40 w-[340px] max-w-[calc(100vw-24px)] origin-top-right overflow-hidden rounded-3xl text-stone-900 dark:text-zinc-100 sm:w-[410px]"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-stone-200/80 px-4 py-3 dark:border-zinc-800">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-600 text-white shadow-sm">
                <Sparkles className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-extrabold">
                  Trợ lý AI (Gemini)
                </p>
                <p className="truncate text-[10px] font-medium text-stone-500 dark:text-zinc-400">
                  Model: <code className="font-mono">{model}</code>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAiSettings();
                }}
                title="Cài đặt Gemini API Key & Model"
                aria-label="Cài đặt Trợ lý AI"
                className="t-press flex h-8 w-8 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-200/70 hover:text-stone-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <Settings className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  abortRef.current?.abort();
                  onClose();
                }}
                aria-label="Đóng Trợ lý AI"
                className="t-press flex h-8 w-8 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-200/70 hover:text-stone-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="max-h-[72vh] overflow-y-auto p-3.5">
            {/* Cảnh báo mất mạng */}
            {!isOnline && (
              <div className="mb-3 flex items-center gap-2 rounded-2xl border border-amber-300/80 bg-amber-50 p-3 text-xs font-semibold text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/45 dark:text-amber-200">
                <WifiOff className="h-4 w-4 shrink-0" />
                <span>Cần kết nối mạng để dùng AI.</span>
              </div>
            )}

            {/* Nhắc nhẹ quyền riêng tư nếu đang dùng AI trên ghi chú vốn có mã hóa */}
            {isEncryptedNote && (
              <div className="mb-3 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-900 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-200">
                Ghi chú này đang mở khóa tạm. Nội dung bạn gửi cho AI sẽ được
                chuyển trực tiếp tới Google Gemini bằng API Key của bạn.
              </div>
            )}

            {/* Chưa nhập API Key */}
            {!hasApiKey ? (
              <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50/80 p-4 text-center dark:border-zinc-700 dark:bg-zinc-900/60">
                <p className="text-xs font-bold text-stone-800 dark:text-zinc-100">
                  Chưa thiết lập Gemini API Key
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-stone-500 dark:text-zinc-400">
                  Nhập API Key cá nhân (BYOK) của bạn trong phần Cài đặt để kích
                  hoạt Trợ lý AI trực tiếp từ trình duyệt.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAiSettings();
                  }}
                  className="t-press mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-accent-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-accent-700"
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span>Cấu hình Gemini API Key</span>
                </button>
              </div>
            ) : loading ? (
              /* Trạng thái Đang xử lý mượt mà */
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16, ease: EASE_SMOOTH }}
                className="flex flex-col items-center justify-center rounded-2xl border border-accent-200/80 bg-accent-50/50 px-4 py-8 text-center dark:border-accent-500/30 dark:bg-accent-500/10"
              >
                <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-600 text-white shadow-md">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
                <p className="mt-3.5 text-xs font-extrabold text-stone-900 dark:text-zinc-50">
                  Trợ lý AI đang xử lý...
                </p>
                <p className="mt-1 max-w-[260px] truncate text-[11px] text-stone-500 dark:text-zinc-400">
                  {activeTaskLabel}
                </p>
                <button
                  type="button"
                  onClick={handleCancelGeneration}
                  className="t-press mt-4 rounded-xl border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                >
                  Hủy yêu cầu
                </button>
              </motion.div>
            ) : resultHtml && resultRaw ? (
              /* Khung xem trước kết quả an toàn (không tự ghi đè) */
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, ease: EASE_SMOOTH }}
                className="space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-accent-700 dark:text-accent-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    Xem trước kết quả AI
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setResultRaw(null);
                      setResultHtml(null);
                    }}
                    className="text-[11px] font-semibold text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                  >
                    ← Chọn tác vụ khác
                  </button>
                </div>

                <div
                  className="docx-reader max-h-60 overflow-y-auto rounded-2xl border border-stone-200/90 bg-white/95 p-3.5 text-xs leading-relaxed text-stone-800 shadow-inner dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-100"
                  dangerouslySetInnerHTML={{ __html: resultHtml }}
                />

                {/* 3 nút hành động bắt buộc: Chèn vào cuối | Thay thế đoạn chọn / toàn bài | Hủy */}
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      onInsertAtEnd(resultHtml);
                      onClose();
                    }}
                    className="t-press flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-accent-600 px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-accent-700"
                  >
                    <FilePlus2 className="h-3.5 w-3.5 shrink-0" />
                    <span>Chèn vào cuối</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onReplaceContent(resultHtml, resultScopeRange);
                      onClose();
                    }}
                    className="t-press flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-accent-300 bg-accent-50 px-3 py-2 text-xs font-bold text-accent-700 hover:bg-accent-100 dark:border-accent-500/40 dark:bg-accent-500/15 dark:text-accent-200 dark:hover:bg-accent-500/25"
                  >
                    <Replace className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {resultScopeRange
                        ? 'Thay thế đoạn chọn'
                        : 'Thay thế toàn bài'}
                    </span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setResultRaw(null);
                    setResultHtml(null);
                    onClose();
                  }}
                  className="t-press flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Hủy</span>
                </button>
              </motion.div>
            ) : (
              /* Danh sách chọn nhanh 5 tác vụ AI */
              <div className="space-y-3">
                {/* Phạm vi áp dụng: đoạn đang bôi đen hoặc toàn bộ ghi chú */}
                <div className="flex items-center justify-between gap-2 rounded-xl bg-stone-100/90 px-3 py-2 text-[11px] dark:bg-zinc-900/90">
                  <span className="font-semibold text-stone-600 dark:text-zinc-300">
                    {effectiveUseSelection
                      ? `Đoạn đang bôi đen (${selection!.text.trim().length} ký tự)`
                      : 'Áp dụng cho toàn bộ ghi chú'}
                  </span>
                  {hasValidSelection && (
                    <button
                      type="button"
                      onClick={() => setUseSelection((prev) => !prev)}
                      className="font-bold text-accent-700 hover:underline dark:text-accent-300"
                    >
                      {useSelection ? 'Dùng cả bài' : 'Dùng đoạn chọn'}
                    </button>
                  )}
                </div>

                {/* Thông báo lỗi tiếng Việt rõ ràng */}
                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium leading-snug">{error}</p>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenAiSettings();
                        }}
                        className="mt-1.5 font-bold underline"
                      >
                        Mở Cài đặt Trợ lý AI →
                      </button>
                    </div>
                  </div>
                )}

                {/* 4 tác vụ nhanh */}
                <div className="space-y-1">
                  {PRESET_TASKS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={!isOnline}
                        onClick={() => void executeTask(item.id, item.label)}
                        className="t-press flex w-full items-start gap-2.5 rounded-2xl px-2.5 py-2 text-left transition hover:bg-stone-100 disabled:opacity-50 dark:hover:bg-zinc-800/90"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-600 dark:bg-accent-500/15 dark:text-accent-300">
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-stone-900 dark:text-zinc-100">
                            {item.label}
                          </p>
                          <p className="mt-0.5 text-[11px] leading-snug text-stone-500 dark:text-zinc-400">
                            {item.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Tác vụ thứ 5: Yêu cầu tùy chỉnh */}
                <form
                  onSubmit={handleCustomSubmit}
                  className="border-t border-stone-200/80 pt-3 dark:border-zinc-800"
                >
                  <label
                    htmlFor="ai-custom-prompt"
                    className="mb-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-zinc-400"
                  >
                    <span>Yêu cầu tùy chỉnh</span>
                    <span className="inline-flex items-center gap-0.5 font-normal normal-case">
                      Enter <CornerDownLeft className="h-3 w-3" />
                    </span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="ai-custom-prompt"
                      type="text"
                      disabled={!isOnline}
                      value={customPrompt}
                      onChange={(e) => setCustomPrompt(e.target.value)}
                      placeholder="VD: Dịch sang tiếng Anh, Giải thích dễ hiểu hơn..."
                      className="min-h-[40px] flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-accent-500 focus:ring-2 focus:ring-accent-500/20 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                    />
                    <button
                      type="submit"
                      disabled={!isOnline || !customPrompt.trim()}
                      aria-label="Gửi yêu cầu tùy chỉnh cho AI"
                      className="t-press flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-600 text-white shadow-sm hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
