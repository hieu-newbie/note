import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import { verifyExistingLockPassword } from '../../services/noteCryptoService';
import { BACKDROP_VARIANTS, MODAL_VARIANTS } from '../../utils/motionPresets';

interface LockNoteModalProps {
  open: boolean;
  noteTitle: string;
  hasExistingLockedNotes: boolean;
  hasSessionPassword: boolean;
  onLockWithNewOrEnteredPassword: (password: string) => Promise<void>;
  onLockWithSessionPassword: () => Promise<void>;
  onClose: () => void;
}

const MIN_PASSWORD_LENGTH = 4;

export function LockNoteModal({
  open,
  noteTitle,
  hasExistingLockedNotes,
  hasSessionPassword,
  onLockWithNewOrEnteredPassword,
  onLockWithSessionPassword,
  onClose,
}: LockNoteModalProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPassword('');
    setConfirmPassword('');
    setShowPass(false);
    setError(null);
    setSubmitting(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (hasExistingLockedNotes && hasSessionPassword) {
      setSubmitting(true);
      try {
        await onLockWithSessionPassword();
        onClose();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Không thể mã hóa ghi chú.'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Mật khẩu / mã PIN phải có ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`);
      return;
    }

    if (!hasExistingLockedNotes && password !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp. Vui lòng nhập lại.');
      return;
    }

    setSubmitting(true);
    try {
      if (hasExistingLockedNotes) {
        const matches = await verifyExistingLockPassword(password);
        if (!matches) {
          setError(
            'Mật khẩu không khớp với các ghi chú đang khóa hiện có. Hãy nhập đúng mật khẩu khóa của bạn.'
          );
          return;
        }
      }

      await onLockWithNewOrEnteredPassword(password);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể mã hóa ghi chú này.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="lock-note-modal-title"
          variants={BACKDROP_VARIANTS}
          initial="initial"
          animate="animate"
          exit="exit"
          className="glass-backdrop fixed inset-0 z-[60] flex items-center justify-center p-4"
          onClick={() => {
            if (!submitting) onClose();
          }}
        >
          <motion.div
            variants={MODAL_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            className="glass-modal w-full max-w-md rounded-3xl p-6 text-stone-900 dark:text-zinc-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-600 text-white shadow-sm">
                  <Lock className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <h2
                    id="lock-note-modal-title"
                    className="text-base font-extrabold"
                  >
                    Khóa &amp; Mã hóa ghi chú
                  </h2>
                  <p className="truncate text-xs text-stone-500 dark:text-zinc-400">
                    {noteTitle.trim() || 'Ghi chú chưa có tiêu đề'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                aria-label="Đóng"
                className="t-press flex h-10 w-10 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-200/70 disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Cảnh báo bắt buộc về mã hóa cục bộ */}
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-300/80 bg-amber-50/90 p-3.5 text-xs leading-relaxed text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/45 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <p>
                <strong>Lưu ý quan trọng:</strong> Dữ liệu được mã hóa cục bộ.
                Nếu quên mật khẩu, bạn sẽ không thể khôi phục nội dung ghi chú
                này.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {hasExistingLockedNotes && hasSessionPassword ? (
                <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-xs text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <p className="leading-relaxed">
                    Ghi chú này sẽ được mã hóa bằng{' '}
                    <strong>mật khẩu khóa phiên hiện tại</strong> (AES-256-GCM +
                    PBKDF2 150.000 vòng) và xóa sạch bản rõ khỏi IndexedDB.
                  </p>
                </div>
              ) : (
                <>
                  <div>
                    <label
                      htmlFor="lock-note-password"
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-zinc-400"
                    >
                      {hasExistingLockedNotes
                        ? 'Nhập mật khẩu khóa hiện tại của bạn'
                        : 'Đặt Mật khẩu / Mã PIN'}
                    </label>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                      <input
                        id="lock-note-password"
                        type={showPass ? 'text' : 'password'}
                        autoFocus
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setError(null);
                        }}
                        placeholder="Tối thiểu 4 ký tự..."
                        className="min-h-[44px] w-full rounded-2xl border border-stone-200 bg-white py-2.5 pl-10 pr-11 text-sm text-stone-900 outline-none transition focus:border-accent-500 focus:ring-2 focus:ring-accent-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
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
                  </div>

                  {!hasExistingLockedNotes && (
                    <div>
                      <label
                        htmlFor="lock-note-password-confirm"
                        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-zinc-400"
                      >
                        Xác nhận Mật khẩu / Mã PIN
                      </label>
                      <input
                        id="lock-note-password-confirm"
                        type={showPass ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          setError(null);
                        }}
                        placeholder="Nhập lại mật khẩu để xác nhận..."
                        className="min-h-[44px] w-full rounded-2xl border border-stone-200 bg-white px-4 py-2.5 text-sm text-stone-900 outline-none transition focus:border-accent-500 focus:ring-2 focus:ring-accent-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                      />
                    </div>
                  )}
                </>
              )}

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
                >
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={onClose}
                  className="t-press min-h-[44px] rounded-2xl border border-stone-200 bg-white px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="t-press flex min-h-[44px] items-center gap-2 rounded-2xl bg-accent-600 px-5 py-2 text-sm font-bold text-white shadow-sm hover:bg-accent-700 disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Đang mã hóa...</span>
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4" />
                      <span>Khóa ghi chú</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
