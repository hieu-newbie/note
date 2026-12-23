import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useToast } from '../context/ToastContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2 sm:bottom-6 sm:right-6"
    >
      {toasts.map((toast) => {
        const styleMap = {
          success:
            'border-emerald-200 bg-white text-stone-800 dark:border-emerald-800/70 dark:bg-zinc-900 dark:text-zinc-100',
          error:
            'border-rose-200 bg-white text-stone-800 dark:border-rose-800/70 dark:bg-zinc-900 dark:text-zinc-100',
          info: 'border-stone-200 bg-white text-stone-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100',
        };

        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'error'
              ? AlertCircle
              : Info;

        const iconColor =
          toast.type === 'success'
            ? 'text-emerald-500'
            : toast.type === 'error'
              ? 'text-rose-500'
              : 'text-accent-500';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex animate-slide-up items-center gap-3 rounded-xl border px-4 py-3 shadow-lg backdrop-blur-md ${styleMap[toast.type]}`}
          >
            <Icon className={`h-5 w-5 shrink-0 ${iconColor}`} />
            <p className="text-sm font-medium leading-snug">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Đóng thông báo"
              className="ml-auto rounded-lg p-1 text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
