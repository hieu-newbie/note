import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { TOAST_VARIANTS } from '../../utils/motionPresets';

export function ToastViewport() {
  const { toasts, dismissToast } = useToast();

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-5 right-5 z-[70] flex max-w-sm flex-col gap-2.5 px-2 sm:px-0"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const iconColor =
            toast.type === 'success'
              ? 'text-emerald-600 dark:text-emerald-400'
              : toast.type === 'error'
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-accent-600 dark:text-accent-400';

          const barColor =
            toast.type === 'success'
              ? 'bg-emerald-500'
              : toast.type === 'error'
                ? 'bg-rose-500'
                : 'bg-accent-500';

          return (
            <motion.div
              key={toast.id}
              layout
              role="status"
              variants={TOAST_VARIANTS}
              initial="initial"
              animate="animate"
              exit="exit"
              className="glass-toast pointer-events-auto relative flex items-center gap-3 overflow-hidden rounded-2xl py-3 pl-4 pr-3 text-sm text-stone-900 dark:text-zinc-100"
            >
              <span
                aria-hidden="true"
                className={`absolute inset-y-2 left-1.5 w-1 rounded-full ${barColor}`}
              />
              <span className={`shrink-0 pl-1.5 ${iconColor}`}>
                {toast.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : toast.type === 'error' ? (
                  <XCircle className="h-4 w-4" />
                ) : (
                  <Info className="h-4 w-4" />
                )}
              </span>
              <p className="flex-1 font-medium leading-snug">{toast.message}</p>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Đóng thông báo"
                className="t-press flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-200/60 hover:text-stone-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
