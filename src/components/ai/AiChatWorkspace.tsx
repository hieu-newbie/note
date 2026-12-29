import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  BookOpen,
  Bot,
  Check,
  Copy,
  FilePlus2,
  Menu,
  RotateCcw,
  Send,
  Settings,
  Sparkles,
  Square,
  User,
  WifiOff,
  X,
} from 'lucide-react';
import type { AiChatMessage, Note } from '../../types/notebook';
import { aiOutputToSafeTiptapHtml, runGeminiChat } from '../../utils/ai';
import { EASE_SMOOTH } from '../../utils/motionPresets';

interface AiChatWorkspaceProps {
  messages: AiChatMessage[];
  isOnline: boolean;
  apiKey: string;
  model: string;
  hasApiKey: boolean;
  /** Chỉ truyền danh sách ghi chú đang hoạt động & CHƯA khóa để bảo mật tuyệt đối */
  availableNotes: Note[];
  onAppendMessage: (msg: AiChatMessage) => void;
  onClearMessages: () => void;
  onSaveReplyAsNote: (title: string, rawMarkdown: string) => Promise<void>;
  onOpenAiSettings: () => void;
  onOpenMobileMenu: () => void;
}

const STARTER_PROMPTS = [
  'Lên dàn ý kế hoạch học tập hiệu quả cho tuần này',
  'Giúp mình tóm tắt nhanh cách ghi chú theo phương pháp Cornell',
  'Gợi ý 5 ý tưởng viết nhật ký cuối ngày ngắn gọn',
  'Tạo checklist chuẩn bị cho một chuyến du lịch cuối tuần',
];

export function AiChatWorkspace({
  messages,
  isOnline,
  apiKey,
  model,
  hasApiKey,
  availableNotes,
  onAppendMessage,
  onClearMessages,
  onSaveReplyAsNote,
  onOpenAiSettings,
  onOpenMobileMenu,
}: AiChatWorkspaceProps) {
  const [input, setInput] = useState('');
  const [selectedNoteId, setSelectedNoteId] = useState<string>('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Chỉ giữ ghi chú chưa khóa & chưa bị xóa
  const unlockedNotes = useMemo(
    () =>
      availableNotes.filter(
        (n) => !n.isLocked && typeof n.deletedAt !== 'number'
      ),
    [availableNotes]
  );

  const attachedNote = useMemo(
    () => unlockedNotes.find((n) => n.id === selectedNoteId) ?? null,
    [unlockedNotes, selectedNoteId]
  );

  // Tự động xóa chọn nếu ghi chú đính kèm vừa bị khóa hoặc xóa
  useEffect(() => {
    if (selectedNoteId && !attachedNote) {
      setSelectedNoteId('');
    }
  }, [selectedNoteId, attachedNote]);

  // Tự cuộn xuống tin nhắn mới nhất
  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, sending]);

  // Tự động giãn chiều cao ô nhập tin nhắn mượt mà theo nội dung
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [input]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    if (!isOnline) {
      setError('Cần kết nối mạng để trò chuyện với AI.');
      return;
    }

    if (!hasApiKey) {
      setError(
        'Bạn chưa thiết lập Gemini API Key. Hãy bấm "Cài đặt AI" để nhập khóa.'
      );
      return;
    }

    setError(null);
    setInput('');

    const userMsg: AiChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      text: trimmed,
      createdAt: Date.now(),
      attachedNoteTitle: attachedNote
        ? attachedNote.title.trim() || 'Ghi chú chưa có tiêu đề'
        : undefined,
    };

    const historySnapshot = messages.map((m) => ({
      role: m.role,
      text: m.text,
    }));

    onAppendMessage(userMsg);

    const controller = new AbortController();
    abortRef.current = controller;
    setSending(true);

    try {
      const reply = await runGeminiChat({
        apiKey,
        model,
        history: historySnapshot,
        userMessage: trimmed,
        noteContext: attachedNote
          ? {
              title: attachedNote.title,
              contentText: attachedNote.contentText,
            }
          : null,
        signal: controller.signal,
      });

      onAppendMessage({
        id: crypto.randomUUID(),
        role: 'model',
        text: reply,
        createdAt: Date.now(),
      });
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
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  const handleSaveAsNote = async (msg: AiChatMessage, index: number) => {
    if (savingId) return;
    setSavingId(msg.id);
    try {
      const prevUserMsg =
        index > 0 && messages[index - 1]?.role === 'user'
          ? messages[index - 1].text
          : '';
      const suggestedTitle =
        prevUserMsg.trim().slice(0, 64) || 'Ghi chú từ Trợ lý AI';
      await onSaveReplyAsNote(suggestedTitle, msg.text);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <main
      aria-label="Không gian trò chuyện với AI"
      className="flex h-full min-w-0 flex-1 flex-col bg-[#f4f1ea] text-stone-900 dark:bg-[#0d0d11] dark:text-zinc-100"
    >
      {/* Thanh tiêu đề trên cùng */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200/80 bg-[#f9f7f2]/90 px-3 py-2.5 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#131319]/90 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Mở menu thư mục"
            className="t-press flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-stone-200/90 bg-white text-stone-700 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 md:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accent-600 text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </span>

          <div className="min-w-0">
            <h2 className="truncate text-sm font-extrabold sm:text-base">
              Trò chuyện với AI
            </h2>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-stone-500 dark:text-zinc-400">
              <span className="font-mono font-semibold text-accent-700 dark:text-accent-300">
                {model}
              </span>
              {!isOnline && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.2 font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                  <WifiOff className="h-3 w-3" />
                  Ngoại tuyến
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {messages.length > 0 && (
            <button
              type="button"
              disabled={sending}
              onClick={() => {
                abortRef.current?.abort();
                setError(null);
                onClearMessages();
              }}
              title="Bắt đầu cuộc trò chuyện mới"
              className="t-press flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stone-200/90 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-100 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Đoạn chat mới</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAiSettings}
            title="Cài đặt Gemini API Key & Model"
            className="t-press flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stone-200/90 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 hover:border-accent-400 hover:text-accent-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-accent-500"
          >
            <Settings className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Cài đặt AI</span>
          </button>
        </div>
      </header>

      {/* Khu vực nội dung hội thoại */}
      <div className="flex-1 overflow-y-auto px-3 py-5 sm:px-6">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
          {!isOnline && (
            <div className="flex items-center gap-2.5 rounded-2xl border border-amber-300/80 bg-amber-50 p-3.5 text-xs font-semibold text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/45 dark:text-amber-200">
              <WifiOff className="h-4 w-4 shrink-0" />
              <span>Cần kết nối mạng để dùng AI.</span>
            </div>
          )}

          {!hasApiKey && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent-200 bg-accent-50/75 p-4 text-xs dark:border-accent-500/30 dark:bg-accent-500/10">
              <div className="min-w-0 flex-1">
                <p className="font-bold text-stone-900 dark:text-zinc-100">
                  Chưa thiết lập Gemini API Key
                </p>
                <p className="mt-0.5 text-stone-600 dark:text-zinc-400">
                  Nhập API Key cá nhân (BYOK) trong Cài đặt để bắt đầu trò
                  chuyện trực tiếp từ trình duyệt.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenAiSettings}
                className="t-press flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-accent-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-accent-700"
              >
                <Settings className="h-3.5 w-3.5" />
                <span>Cấu hình API Key</span>
              </button>
            </div>
          )}

          {/* Màn hình chào khi chưa có tin nhắn */}
          {messages.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: EASE_SMOOTH }}
              className="my-auto flex flex-col items-center py-8 text-center sm:py-12"
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-white text-accent-600 shadow-sheet dark:bg-zinc-900 dark:text-accent-400 dark:shadow-sheet-dark">
                <Bot className="h-8 w-8" />
              </div>
              <h3 className="mt-4 text-lg font-extrabold tracking-tight text-stone-900 dark:text-zinc-50 sm:text-xl">
                Xin chào! Mình có thể giúp gì cho sổ tay hôm nay?
              </h3>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-stone-500 dark:text-zinc-400 sm:text-sm">
                Hỏi đáp, lên ý tưởng, học tập hoặc đính kèm một ghi chú bên dưới
                để cùng phân tích. Kết quả có thể lưu thẳng thành ghi chú mới
                chỉ với 1 chạm.
              </p>

              <div className="mt-6 grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={!isOnline || !hasApiKey || sending}
                    onClick={() => void sendMessage(prompt)}
                    className="t-press rounded-2xl border border-stone-200/90 bg-white/85 px-4 py-3 text-left text-xs font-semibold leading-relaxed text-stone-700 shadow-sm transition hover:border-accent-400 hover:text-accent-700 disabled:cursor-not-allowed disabled:opacity-55 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-200 dark:hover:border-accent-500"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </motion.div>
          ) : (
            <AnimatePresence initial={false}>
              {messages.map((msg, idx) => {
                const isUser = msg.role === 'user';
                const renderedHtml = isUser
                  ? null
                  : aiOutputToSafeTiptapHtml(msg.text);

                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18, ease: EASE_SMOOTH }}
                    className={`flex items-start gap-2.5 ${
                      isUser ? 'flex-row-reverse' : 'flex-row'
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl shadow-sm ${
                        isUser
                          ? 'bg-accent-600 text-white'
                          : 'bg-white text-accent-600 ring-1 ring-stone-200 dark:bg-zinc-900 dark:text-accent-400 dark:ring-zinc-800'
                      }`}
                    >
                      {isUser ? (
                        <User className="h-4 w-4" />
                      ) : (
                        <Sparkles className="h-4 w-4" />
                      )}
                    </span>

                    <div
                      className={`min-w-0 max-w-[86%] sm:max-w-[82%] ${
                        isUser ? 'items-end' : 'items-start'
                      } flex flex-col`}
                    >
                      {isUser && msg.attachedNoteTitle && (
                        <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-stone-200/80 px-2.5 py-0.5 text-[10px] font-semibold text-stone-600 dark:bg-zinc-800 dark:text-zinc-300">
                          <BookOpen className="h-3 w-3" />
                          Ngữ cảnh: {msg.attachedNoteTitle}
                        </span>
                      )}

                      {isUser ? (
                        <div className="rounded-2xl rounded-tr-md bg-accent-600 px-4 py-2.5 text-sm leading-relaxed text-white shadow-sm whitespace-pre-wrap">
                          {msg.text}
                        </div>
                      ) : (
                        <div className="w-full rounded-2xl rounded-tl-md border border-stone-200/90 bg-white px-4 py-3 text-sm text-stone-800 shadow-sm dark:border-zinc-800 dark:bg-[#17171d] dark:text-zinc-100">
                          <div
                            className="docx-reader text-[13.5px] leading-relaxed [&_pre]:my-2.5 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-zinc-900 [&_pre]:p-3 [&_pre]:font-mono [&_pre]:text-xs [&_pre]:text-zinc-100"
                            dangerouslySetInnerHTML={{
                              __html: renderedHtml ?? '',
                            }}
                          />

                          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-stone-100 pt-2.5 dark:border-zinc-800/80">
                            <button
                              type="button"
                              onClick={() => void handleCopy(msg.id, msg.text)}
                              className="t-press inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-stone-100 px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                                  <span>Đã sao chép</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  <span>Sao chép</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              disabled={savingId === msg.id}
                              onClick={() => void handleSaveAsNote(msg, idx)}
                              className="t-press inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-accent-600/12 px-2.5 py-1 text-[11px] font-bold text-accent-700 hover:bg-accent-600/20 disabled:opacity-50 dark:bg-accent-500/20 dark:text-accent-300 dark:hover:bg-accent-500/30"
                            >
                              <FilePlus2 className="h-3.5 w-3.5" />
                              <span>
                                {savingId === msg.id
                                  ? 'Đang lưu...'
                                  : 'Lưu thành ghi chú mới'}
                              </span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}

          {/* Trạng thái AI đang suy nghĩ */}
          {sending && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: EASE_SMOOTH }}
              className="flex items-start gap-2.5"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-accent-600 ring-1 ring-stone-200 dark:bg-zinc-900 dark:text-accent-400 dark:ring-zinc-800">
                <Sparkles className="h-4 w-4 animate-pulse" />
              </span>
              <div className="flex items-center gap-3 rounded-2xl rounded-tl-md border border-stone-200/90 bg-white px-4 py-3 text-xs font-semibold text-stone-600 shadow-sm dark:border-zinc-800 dark:bg-[#17171d] dark:text-zinc-300">
                <span>Trợ lý AI đang trả lời...</span>
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="t-press inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2 py-1 text-[11px] font-bold text-stone-700 hover:bg-stone-200 dark:bg-zinc-800 dark:text-zinc-200"
                >
                  <Square className="h-2.5 w-2.5 fill-current" />
                  Dừng
                </button>
              </div>
            </motion.div>
          )}

          {/* Thông báo lỗi tiếng Việt rõ ràng */}
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-snug">{error}</p>
                <button
                  type="button"
                  onClick={onOpenAiSettings}
                  className="mt-1.5 font-bold underline"
                >
                  Mở Cài đặt Trợ lý AI →
                </button>
              </div>
              <button
                type="button"
                onClick={() => setError(null)}
                aria-label="Đóng lỗi"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg hover:bg-rose-200/60 dark:hover:bg-rose-900/60"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div ref={scrollEndRef} />
        </div>
      </div>

      {/* Khu vực soạn câu hỏi phía dưới cùng */}
      <div className="border-t border-stone-200/80 bg-[#f9f7f2]/95 px-3 pb-3 pt-2.5 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#131319]/95 sm:px-6 sm:pb-4">
        <div className="mx-auto w-full max-w-3xl space-y-2">
          {/* Đính kèm ngữ cảnh 1 ghi chú chưa khóa (tùy chọn) */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex min-w-0 items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5 shrink-0 text-stone-400" />
              <label
                htmlFor="ai-chat-context-note"
                className="shrink-0 font-semibold text-stone-500 dark:text-zinc-400"
              >
                Ngữ cảnh ghi chú:
              </label>
              <select
                id="ai-chat-context-note"
                value={selectedNoteId}
                onChange={(e) => setSelectedNoteId(e.target.value)}
                className="max-w-[220px] cursor-pointer truncate rounded-lg border border-stone-200/90 bg-white px-2 py-1 text-[11px] font-semibold text-stone-700 outline-none focus:border-accent-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 sm:max-w-[300px]"
              >
                <option value="">Không đính kèm (Trò chuyện tự do)</option>
                {unlockedNotes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title.trim() || 'Ghi chú chưa có tiêu đề'}
                  </option>
                ))}
              </select>
            </div>

            <span className="hidden text-[10px] text-stone-400 dark:text-zinc-500 sm:inline">
              Ghi chú đang khóa luôn được ẩn khỏi AI
            </span>
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-end gap-2 rounded-2xl border border-stone-200/90 bg-white p-1.5 shadow-sm focus-within:border-accent-500 focus-within:ring-2 focus-within:ring-accent-500/20 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <textarea
              ref={textareaRef}
              rows={1}
              disabled={!isOnline || sending}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                isOnline
                  ? 'Nhắn tin cho Trợ lý AI...'
                  : 'Cần kết nối mạng để dùng AI...'
              }
              aria-label="Nhập tin nhắn cho Trợ lý AI"
              className="max-h-36 min-h-[44px] flex-1 resize-none overflow-y-auto bg-transparent px-3 py-2.5 text-sm leading-5 text-stone-900 outline-none placeholder:text-stone-400 disabled:cursor-not-allowed disabled:opacity-60 dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
            <button
              type="submit"
              disabled={!isOnline || sending || !input.trim()}
              aria-label="Gửi tin nhắn cho AI"
              className="t-press flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-600 text-white shadow-sm hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Send className="h-4.5 w-4.5" />
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
