import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type TouchEvent,
  type WheelEvent,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowDown,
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
import {
  AiStreamingMarkdown,
  parseSanitizedHtmlToStreamingDoc,
  sliceMarkdownByProgress,
  type ParsedStreamingDoc,
} from './AiStreamingMarkdown';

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

type AiPhase = 'idle' | 'thinking' | 'writing';

interface ActiveStreamState {
  id: string;
  fullMarkdown: string;
  safeHtml: string;
  parsedDoc: ParsedStreamingDoc;
  revealedUnits: number;
}

const STARTER_PROMPTS = [
  'Lên dàn ý kế hoạch học tập hiệu quả cho tuần này',
  'Giúp mình tóm tắt nhanh cách ghi chú theo phương pháp Cornell',
  'Gợi ý 5 ý tưởng viết nhật ký cuối ngày ngắn gọn',
  'Tạo checklist chuẩn bị cho một chuyến du lịch cuối tuần',
];

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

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
  const [phase, setPhase] = useState<AiPhase>('idle');
  const [activeStream, setActiveStream] = useState<ActiveStreamState | null>(
    null
  );
  const [justCompletedId, setJustCompletedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [showJumpBottom, setShowJumpBottom] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const rafRef = useRef<number | null>(null);
  const activeStreamRef = useRef<ActiveStreamState | null>(null);
  activeStreamRef.current = activeStream;

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isAutoScrollPausedRef = useRef(false);
  const lastScrollAtRef = useRef(0);
  const lastTouchYRef = useRef<number | null>(null);

  const isBusy = phase !== 'idle';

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

  // Tự động giãn chiều cao ô nhập tin nhắn mượt mà theo nội dung
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [input]);

  // Cuộn mượt thông minh: tự cuộn khi ở gần đáy, tạm dừng nếu người dùng kéo lên đọc tin cũ
  const scrollToBottom = useCallback((force = false) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    if (!force && isAutoScrollPausedRef.current) return;

    const now = performance.now();
    if (!force && now - lastScrollAtRef.current < 90) return;
    lastScrollAtRef.current = now;

    if (force) {
      isAutoScrollPausedRef.current = false;
      setShowJumpBottom(false);
    }

    container.scrollTo({
      top: container.scrollHeight,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }, []);

  const handleContainerScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distanceFromBottom <= 32) {
      isAutoScrollPausedRef.current = false;
      setShowJumpBottom(false);
    } else if (distanceFromBottom > 68) {
      isAutoScrollPausedRef.current = true;
      setShowJumpBottom(true);
    }
  };

  const handleContainerWheel = (e: WheelEvent<HTMLDivElement>) => {
    // Nếu người dùng lăn chuột lên trên -> tạm dừng auto-scroll ngay lập tức
    if (e.deltaY < 0) {
      const el = scrollContainerRef.current;
      if (el && el.scrollHeight > el.clientHeight + 24) {
        isAutoScrollPausedRef.current = true;
        setShowJumpBottom(true);
      }
    }
  };

  const handleContainerTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    lastTouchYRef.current = e.touches[0]?.clientY ?? null;
  };

  const handleContainerTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    const currentY = e.touches[0]?.clientY;
    if (currentY == null || lastTouchYRef.current == null) return;
    // Vuốt ngón tay xuống dưới để kéo nội dung lên xem tin cũ
    if (currentY - lastTouchYRef.current > 6) {
      const el = scrollContainerRef.current;
      if (el && el.scrollHeight > el.clientHeight + 24) {
        isAutoScrollPausedRef.current = true;
        setShowJumpBottom(true);
      }
    }
    lastTouchYRef.current = currentY;
  };

  // Theo dõi thay đổi tin nhắn / pha / tiến độ đổ chữ để tự động cuộn mượt nếu chưa bị tạm dừng
  useEffect(() => {
    scrollToBottom(false);
  }, [messages.length, phase, activeStream?.revealedUnits, scrollToBottom]);

  // Dọn sạch animation frame và fetch khi rời màn hình
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const cancelAnimationLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  // Bắt đầu Pha 2: Đổ chữ mượt từng cụm từ theo 60fps requestAnimationFrame
  const startWritingReveal = useCallback(
    (replyId: string, fullReply: string) => {
      const safeHtml = aiOutputToSafeTiptapHtml(fullReply);
      const parsedDoc = parseSanitizedHtmlToStreamingDoc(safeHtml);

      // Nếu thiết bị bật giảm chuyển động hoặc câu trả lời quá ngắn -> hoàn tất ngay
      if (prefersReducedMotion() || parsedDoc.totalUnits <= 1) {
        setActiveStream(null);
        setPhase('idle');
        setJustCompletedId(replyId);
        onAppendMessage({
          id: replyId,
          role: 'model',
          text: fullReply,
          createdAt: Date.now(),
        });
        return;
      }

      const initialStream: ActiveStreamState = {
        id: replyId,
        fullMarkdown: fullReply,
        safeHtml,
        parsedDoc,
        revealedUnits: 1,
      };
      activeStreamRef.current = initialStream;
      setActiveStream(initialStream);
      setPhase('writing');

      // Tốc độ thích ứng: ngắn ~26 từ/giây, dài hoàn tất gọn trong ~3 giây
      const totalUnits = parsedDoc.totalUnits;
      const unitsPerSecond = Math.max(26, totalUnits / 3.0);
      const startTime = performance.now();
      let lastCommittedUnits = 1;

      const tick = (now: number) => {
        const current = activeStreamRef.current;
        if (!current || current.id !== replyId) return;

        const elapsedSec = Math.max(0, (now - startTime) / 1000);
        const targetUnits = Math.min(
          totalUnits,
          Math.max(1, Math.floor(elapsedSec * unitsPerSecond) + 1)
        );

        if (targetUnits !== lastCommittedUnits) {
          lastCommittedUnits = targetUnits;
          const updated: ActiveStreamState = {
            ...current,
            revealedUnits: targetUnits,
          };
          activeStreamRef.current = updated;
          setActiveStream(updated);
        }

        if (targetUnits >= totalUnits) {
          rafRef.current = null;
          activeStreamRef.current = null;
          setActiveStream(null);
          setPhase('idle');
          setJustCompletedId(replyId);
          onAppendMessage({
            id: replyId,
            role: 'model',
            text: fullReply,
            createdAt: Date.now(),
          });
          return;
        }

        rafRef.current = requestAnimationFrame(tick);
      };

      cancelAnimationLoop();
      rafRef.current = requestAnimationFrame(tick);
    },
    [cancelAnimationLoop, onAppendMessage]
  );

  // Nút ■ Dừng: dừng ngay lập tức ở cả Pha 1 (chờ mạng) lẫn Pha 2 (đang đổ chữ) và tắt toàn bộ hiệu ứng
  const handleStop = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    cancelAnimationLoop();

    const currentStream = activeStreamRef.current;
    if (currentStream) {
      activeStreamRef.current = null;
      setActiveStream(null);

      const partialText = sliceMarkdownByProgress(
        currentStream.fullMarkdown,
        currentStream.revealedUnits,
        currentStream.parsedDoc.totalUnits
      );

      if (partialText.trim()) {
        setJustCompletedId(currentStream.id);
        onAppendMessage({
          id: currentStream.id,
          role: 'model',
          text: partialText,
          createdAt: Date.now(),
        });
      }
    }

    setPhase('idle');
  }, [cancelAnimationLoop, onAppendMessage]);

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isBusy) return;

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
    isAutoScrollPausedRef.current = false;
    setShowJumpBottom(false);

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
    setPhase('thinking');

    // Cuộn ngay xuống cuối khi người dùng vừa gửi tin
    requestAnimationFrame(() => scrollToBottom(true));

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

      if (controller.signal.aborted) return;

      if (abortRef.current === controller) {
        abortRef.current = null;
      }

      const replyId = crypto.randomUUID();
      startWritingReveal(replyId, reply);
    } catch (err) {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      if (err instanceof DOMException && err.name === 'AbortError') {
        setPhase('idle');
        return;
      }
      setPhase('idle');
      setError(
        err instanceof Error
          ? err.message
          : 'Không thể kết nối tới Google Gemini. Vui lòng thử lại.'
      );
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isBusy) {
      handleStop();
      return;
    }
    void sendMessage(input);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isBusy) {
        void sendMessage(input);
      }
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
    window.setTimeout(
      () => setCopiedId((prev) => (prev === id ? null : prev)),
      1800
    );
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

  // Gộp tin nhắn đã hoàn tất & tin nhắn đang đổ chữ theo chung một `id` để chuyển Pha 2 -> Pha 3 không bị nháy DOM
  const renderedMessages = useMemo(() => {
    const items: Array<{
      msg: AiChatMessage;
      streaming: ActiveStreamState | null;
      safeHtml: string | null;
    }> = messages.map((msg) => ({
      msg,
      streaming: null,
      safeHtml: msg.role === 'model' ? aiOutputToSafeTiptapHtml(msg.text) : null,
    }));

    if (
      activeStream &&
      !messages.some((existing) => existing.id === activeStream.id)
    ) {
      items.push({
        msg: {
          id: activeStream.id,
          role: 'model',
          text: activeStream.fullMarkdown,
          createdAt: Date.now(),
        },
        streaming: activeStream,
        safeHtml: activeStream.safeHtml,
      });
    }

    return items;
  }, [messages, activeStream]);

  return (
    <main
      aria-label="Không gian trò chuyện với AI"
      className="relative flex h-full min-w-0 flex-1 flex-col bg-[#f4f1ea] text-stone-900 dark:bg-[#0d0d11] dark:text-zinc-100"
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
          {(messages.length > 0 || activeStream) && (
            <button
              type="button"
              onClick={() => {
                handleStop();
                setError(null);
                setJustCompletedId(null);
                onClearMessages();
              }}
              title="Bắt đầu cuộc trò chuyện mới"
              className="t-press flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stone-200/90 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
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

      {/* Khu vực nội dung hội thoại (hỗ trợ tự cuộn mượt + tạm dừng khi người dùng kéo lên) */}
      <div
        ref={scrollContainerRef}
        onScroll={handleContainerScroll}
        onWheel={handleContainerWheel}
        onTouchStart={handleContainerTouchStart}
        onTouchMove={handleContainerTouchMove}
        className="flex-1 overflow-y-auto px-3 py-5 sm:px-6"
      >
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
          {renderedMessages.length === 0 && phase === 'idle' ? (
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
                    disabled={!isOnline || !hasApiKey || isBusy}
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
              {renderedMessages.map(({ msg, streaming, safeHtml }, idx) => {
                const isUser = msg.role === 'user';
                const isWritingThis = Boolean(streaming);
                const shouldAnimateActions =
                  !isUser && !isWritingThis && justCompletedId === msg.id;

                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, ease: EASE_SMOOTH }}
                    className={`flex items-start gap-2.5 ${
                      isUser ? 'flex-row-reverse' : 'flex-row'
                    }`}
                  >
                    <span
                      className={`ai-avatar-wrap flex h-8 w-8 shrink-0 items-center justify-center rounded-xl shadow-sm ${
                        isUser
                          ? 'bg-accent-600 text-white'
                          : `${
                              isWritingThis ? 'ai-avatar-writing' : ''
                            } bg-white text-accent-600 ring-1 ring-stone-200 dark:bg-zinc-900 dark:text-accent-400 dark:ring-zinc-800`
                      }`}
                    >
                      {isUser ? (
                        <User className="h-4 w-4" />
                      ) : (
                        <Sparkles
                          className={`h-4 w-4 ${
                            isWritingThis ? 'ai-sparkle-orbit' : ''
                          }`}
                        />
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
                        <div className="whitespace-pre-wrap rounded-2xl rounded-tr-md bg-accent-600 px-4 py-2.5 text-sm leading-relaxed text-white shadow-sm">
                          {msg.text}
                        </div>
                      ) : (
                        <div
                          className={`ai-bubble-card w-full rounded-2xl rounded-tl-md border border-stone-200/90 bg-white px-4 py-3 text-sm text-stone-800 shadow-sm dark:border-zinc-800 dark:bg-[#17171d] dark:text-zinc-100 ${
                            isWritingThis ? 'ai-bubble-streaming' : ''
                          }`}
                        >
                          <AiStreamingMarkdown
                            safeHtml={safeHtml ?? ''}
                            isStreaming={isWritingThis}
                            revealedUnits={streaming?.revealedUnits ?? 0}
                            parsedDoc={streaming?.parsedDoc}
                          />

                          {/* Pha 2: nút Dừng tinh gọn khi đang đổ chữ | Pha 3: các nút hành động fade-in + trượt lên */}
                          {isWritingThis ? (
                            <div className="mt-3 flex items-center justify-between gap-2 border-t border-stone-100 pt-2.5 dark:border-zinc-800/80">
                              <span className="inline-flex items-center gap-2 text-[11px] font-semibold text-stone-500 dark:text-zinc-400">
                                <span className="ai-thinking-dots" aria-hidden="true">
                                  <span className="ai-thinking-dot" />
                                  <span className="ai-thinking-dot" />
                                  <span className="ai-thinking-dot" />
                                </span>
                                <span>Đang viết câu trả lời...</span>
                              </span>

                              <button
                                type="button"
                                onClick={handleStop}
                                className="t-press inline-flex min-h-[32px] items-center gap-1.5 rounded-xl bg-stone-100 px-2.5 py-1 text-[11px] font-bold text-stone-700 hover:bg-stone-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                              >
                                <Square className="h-2.5 w-2.5 fill-current" />
                                <span>Dừng</span>
                              </button>
                            </div>
                          ) : (
                            <div
                              className={`mt-3 flex flex-wrap items-center gap-1.5 border-t border-stone-100 pt-2.5 dark:border-zinc-800/80 ${
                                shouldAnimateActions ? 'ai-actions-reveal' : ''
                              }`}
                            >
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
                          )}
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}

          {/* Pha 1: Đang chờ AI suy nghĩ (Icon xoay/nhịp thở + quầng sáng, Shimmer text + 3 chấm nhảy, viền phát sáng chạy chậm) */}
          {phase === 'thinking' && (
            <motion.div
              key="ai-thinking-indicator"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: EASE_SMOOTH }}
              role="status"
              aria-live="polite"
              className="flex items-start gap-2.5"
            >
              <span className="ai-avatar-wrap ai-avatar-thinking flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-accent-600 ring-1 ring-accent-500/35 shadow-sm dark:bg-zinc-900 dark:text-accent-400 dark:ring-accent-400/40">
                <Sparkles className="ai-sparkle-orbit h-4 w-4" />
              </span>

              <div className="ai-thinking-shell max-w-full">
                <div className="ai-thinking-inner flex flex-wrap items-center gap-3 bg-white px-4 py-3 text-xs font-semibold text-stone-700 dark:bg-[#17171d] dark:text-zinc-200">
                  <div className="flex items-center gap-2">
                    <span className="ai-shimmer-text font-semibold tracking-[0.005em]">
                      Trợ lý AI đang trả lời...
                    </span>
                    <span className="ai-thinking-dots" aria-hidden="true">
                      <span className="ai-thinking-dot" />
                      <span className="ai-thinking-dot" />
                      <span className="ai-thinking-dot" />
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleStop}
                    className="t-press inline-flex min-h-[30px] items-center gap-1.5 rounded-lg bg-stone-100 px-2.5 py-1 text-[11px] font-bold text-stone-700 hover:bg-stone-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                  >
                    <Square className="h-2.5 w-2.5 fill-current" />
                    <span>Dừng</span>
                  </button>
                </div>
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

          <div className="h-1 shrink-0" aria-hidden="true" />
        </div>
      </div>

      {/* Nút cuộn nhanh xuống cuối khi người dùng chủ động kéo lên đọc tin cũ */}
      <AnimatePresence>
        {showJumpBottom && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.96 }}
            transition={{ duration: 0.16, ease: EASE_SMOOTH }}
            className="pointer-events-none absolute bottom-[126px] left-0 right-0 z-20 flex justify-center px-4"
          >
            <button
              type="button"
              onClick={() => scrollToBottom(true)}
              className="glass-dock t-press pointer-events-auto inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold text-stone-700 hover:text-accent-700 dark:text-zinc-200 dark:hover:text-accent-300"
            >
              <ArrowDown className="h-3.5 w-3.5" />
              <span>
                {isBusy ? 'Theo dõi câu trả lời' : 'Cuộn xuống cuối'}
              </span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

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
              disabled={!isOnline || isBusy}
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
            {isBusy ? (
              <button
                type="button"
                onClick={handleStop}
                title="Dừng AI trả lời"
                aria-label="Dừng AI trả lời"
                className="t-press flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-stone-800 text-white shadow-sm hover:bg-stone-900 dark:bg-zinc-200 dark:text-zinc-950 dark:hover:bg-white"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!isOnline || !input.trim()}
                aria-label="Gửi tin nhắn cho AI"
                className="t-press flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-600 text-white shadow-sm hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Send className="h-4.5 w-4.5" />
              </button>
            )}
          </form>
        </div>
      </div>
    </main>
  );
}
