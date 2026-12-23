import { PlusSquare, Share, Smartphone, X } from 'lucide-react';

interface IosInstallGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function IosInstallGuideModal({
  open,
  onClose,
}: IosInstallGuideModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ios-install-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md animate-slide-up rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-50 text-accent-600 dark:bg-accent-500/15 dark:text-accent-500">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h3
                id="ios-install-title"
                className="text-base font-bold text-stone-900 dark:text-zinc-100"
              >
                Cài đặt Sổ Tay trên iPhone / iPad
              </h3>
              <p className="text-xs text-stone-500 dark:text-zinc-400">
                Chỉ cần 2 bước trên trình duyệt Safari
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hướng dẫn"
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <ol className="mt-5 space-y-3">
          <li className="flex items-start gap-3 rounded-xl border border-stone-200/80 bg-stone-50/80 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-600 text-xs font-bold text-white">
              1
            </span>
            <div className="text-sm text-stone-700 dark:text-zinc-200">
              Bấm vào nút{' '}
              <strong className="inline-flex items-center gap-1 text-stone-900 dark:text-white">
                <Share className="inline h-4 w-4 text-accent-600 dark:text-accent-500" />
                Chia sẻ
              </strong>{' '}
              ở thanh công cụ phía dưới trình duyệt Safari.
            </div>
          </li>

          <li className="flex items-start gap-3 rounded-xl border border-stone-200/80 bg-stone-50/80 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-600 text-xs font-bold text-white">
              2
            </span>
            <div className="text-sm text-stone-700 dark:text-zinc-200">
              Cuộn xuống chọn{' '}
              <strong className="inline-flex items-center gap-1 text-stone-900 dark:text-white">
                <PlusSquare className="inline h-4 w-4 text-accent-600 dark:text-accent-500" />
                Thêm vào Màn hình chính
              </strong>{' '}
              rồi bấm <strong>Thêm</strong> ở góc phải.
            </div>
          </li>
        </ol>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl bg-accent-600 px-5 text-xs font-semibold text-white hover:bg-accent-700"
          >
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );
}
