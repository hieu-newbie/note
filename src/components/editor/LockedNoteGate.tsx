import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  Trash2,
  Unlock,
} from 'lucide-react';
import type { Note } from '../../types/notebook';
import { NOTE_SWITCH_VARIANTS } from '../../utils/motionPresets';

interface LockedNoteGateProps {
  note: Note;
  isTrashed: boolean;
  onUnlock: (note: Note, password: string) => Promise<void>;
  onMoveToTrash?: (note: Note) => Promise<void>;
  onBackMobile: () => void;
}

export function LockedNoteGate({
  note,
  isTrashed,
  onUnlock,
  onMoveToTrash,
  onBackMobile,
}: LockedNoteGateProps) {
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [shakeCount, setShakeCount] = useState(0);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password || unlocking) return;
    setError(null);
    setUnlocking(true);
    try {
      await onUnlock(note, password);
      setPassword('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Mật khẩu không chính xác. Vui lòng thử lại.'
      );
      setShakeCount((c) => c + 1);
    } finally {
      setUnlocking(false);
    }
  };

  return (
    <main
      aria-label="Mở khóa ghi chú được bảo mật"
      className="flex h-full flex-col bg-[#f4f1ea] dark:bg-[#0d0d11]"
    >
      <header className="flex items-center justify-between gap-2 border-b border-stone-200/80 bg-[#f9f7f2]/90 px-3 py-2.5 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#131319]/90 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onBackMobile}
            aria-label="Quay lại danh sách ghi chú"
            className="t-press flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-stone-200 bg-white text-stone-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 md:hidden"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100/90 px-3 py-1 text-xs font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
            <Lock className="h-3.5 w-3.5" />
            <span>Đã mã hóa cục bộ (AES-256-GCM)</span>
          </span>
        </div>

        {!isTrashed && onMoveToTrash && (
          <button
            type="button"
            onClick={() => void onMoveToTrash(note)}
            title="Chuyển vào Thùng rác"
            aria-label="Chuyển ghi chú vào Thùng rác"
            className="t-press flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200/90 bg-white text-stone-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </header>

      <div className="flex flex-1 items-center justify-center overflow-y-auto p-5">
        <motion.div
          key={note.id}
          variants={NOTE_SWITCH_VARIANTS}
          initial="initial"
          animate="animate"
          exit="exit"
          className="w-full max-w-md"
        >
          <motion.div
            key={shakeCount}
            animate={
              shakeCount > 0
                ? { x: [0, -7, 7, -5, 5, 0] }
                : { x: 0 }
            }
            transition={{ duration: 0.28 }}
            className="glass-modal rounded-3xl p-7 text-center text-stone-900 dark:text-zinc-100 sm:p-8"
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-accent-600/12 text-accent-600 ring-1 ring-accent-500/25 dark:bg-accent-500/20 dark:text-accent-300">
              <Lock className="h-8 w-8" />
            </div>

            <h2 className="mt-5 text-xl font-extrabold tracking-tight">
              {note.title.trim() || 'Ghi chú đã khóa'}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-stone-500 dark:text-zinc-400">
              Nội dung, hình ảnh và tài liệu của ghi chú này đã được mã hóa cục
              bộ. Nhập mật khẩu / mã PIN để giải mã trong phiên hiện tại.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-3.5 text-left">
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type={showPass ? 'text' : 'password'}
                  autoFocus
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError(null);
                  }}
                  placeholder="Nhập mật khẩu / mã PIN..."
                  aria-label="Mật khẩu mở khóa ghi chú"
                  className="min-h-[46px] w-full rounded-2xl border border-stone-200 bg-white py-2.5 pl-10 pr-11 text-sm text-stone-900 outline-none transition focus:border-accent-500 focus:ring-2 focus:ring-accent-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((prev) => !prev)}
                  aria-label={showPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                >
                  {showPass ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={!password || unlocking}
                className="t-press flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-accent-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {unlocking ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Đang giải mã...</span>
                  </>
                ) : (
                  <>
                    <Unlock className="h-4 w-4" />
                    <span>Mở khóa ghi chú</span>
                  </>
                )}
              </button>
            </form>

            <div className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-stone-400 dark:text-zinc-500">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>PBKDF2 SHA-256 (150.000 vòng) • Chỉ giải mã trên RAM</span>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </main>
  );
}
