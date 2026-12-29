import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { BACKDROP_VARIANTS, MODAL_VARIANTS } from '../../utils/motionPresets';

interface IosInstallModalProps {
  open: boolean;
  onClose: () => void;
}

export function IosInstallModal({ open, onClose }: IosInstallModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          variants={BACKDROP_VARIANTS}
          initial="initial"
          animate="animate"
          exit="exit"
          className="glass-backdrop fixed inset-0 z-[60] flex items-center justify-center p-4"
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
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-600 text-white shadow-sm">
                  <Smartphone className="h-5 w-5" />
                </span>
                <div>
                  <h2
                    id="ios-install-title"
                    className="text-base font-extrabold"
                  >
                    Cài đặt trên iPhone / iPad
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-zinc-400">
                    Chỉ cần 2 bước nhanh từ trình duyệt Safari
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng hướng dẫn"
                className="t-press flex h-10 w-10 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-200/70 dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <ol className="mt-5 space-y-3">
              <li className="flex items-start gap-3 rounded-2xl border border-stone-200/85 bg-white/80 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/70">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-100 text-sm font-extrabold text-accent-700 dark:bg-accent-500/20 dark:text-accent-300">
                  1
                </span>
                <div className="text-sm leading-relaxed">
                  Nhấn biểu tượng{' '}
                  <span className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2 py-0.5 font-semibold text-stone-800 dark:bg-zinc-800 dark:text-zinc-100">
                    <Share className="h-3.5 w-3.5 text-accent-600 dark:text-accent-400" />
                    Chia sẻ
                  </span>{' '}
                  trên thanh công cụ dưới cùng của Safari.
                </div>
              </li>

              <li className="flex items-start gap-3 rounded-2xl border border-stone-200/85 bg-white/80 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/70">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-100 text-sm font-extrabold text-accent-700 dark:bg-accent-500/20 dark:text-accent-300">
                  2
                </span>
                <div className="text-sm leading-relaxed">
                  Cuộn xuống và chọn{' '}
                  <span className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2 py-0.5 font-semibold text-stone-800 dark:bg-zinc-800 dark:text-zinc-100">
                    <PlusSquare className="h-3.5 w-3.5 text-accent-600 dark:text-accent-400" />
                    Thêm vào MH chính
                  </span>
                  , sau đó nhấn <strong>Thêm</strong> để sử dụng độc lập 100%
                  offline.
                </div>
              </li>
            </ol>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="t-press min-h-[44px] rounded-2xl bg-accent-600 px-5 py-2 text-sm font-bold text-white hover:bg-accent-700"
              >
                Đã hiểu
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
