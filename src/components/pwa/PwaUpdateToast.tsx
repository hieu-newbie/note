import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { AnimatePresence, motion } from 'framer-motion';
import { RefreshCw, WifiOff, X } from 'lucide-react';
import { POPOVER_VARIANTS } from '../../utils/motionPresets';

/**
 * Thông báo PWA góc màn hình qua `useRegisterSW`:
 * - Khi có phiên bản mới: hiển thị nút "Cập nhật ngay" (không bao giờ xóa dữ liệu IndexedDB).
 * - Khi hoàn tất cache lần đầu: thông báo nhẹ góc phải trên và tự ẩn sau 5 giây.
 */
export function PwaUpdateToast() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(error: unknown) {
      console.error('Lỗi đăng ký Service Worker:', error);
    },
  });

  useEffect(() => {
    if (!offlineReady || needRefresh) return;
    const timer = window.setTimeout(() => {
      setOfflineReady(false);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [offlineReady, needRefresh, setOfflineReady]);

  const visible = offlineReady || needRefresh;

  const handleClose = () => {
    setOfflineReady(false);
    setNeedRefresh(false);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="status"
          aria-live="polite"
          variants={POPOVER_VARIANTS}
          initial="initial"
          animate="animate"
          exit="exit"
          className="fixed right-4 top-4 z-[55] max-w-sm pl-4 sm:pl-0"
        >
          <div className="glass-toast flex items-start gap-3 rounded-2xl p-4 text-stone-900 dark:text-zinc-100">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-600 text-white shadow-sm">
              {needRefresh ? (
                <RefreshCw className="h-4.5 w-4.5" />
              ) : (
                <WifiOff className="h-4.5 w-4.5" />
              )}
            </span>

            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">
                {needRefresh
                  ? 'Đã có bản cập nhật mới'
                  : 'Sẵn sàng dùng không cần mạng'}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-stone-600 dark:text-zinc-400">
                {needRefresh
                  ? 'Tải phiên bản mới nhất của Sổ Tay Cá Nhân. Toàn bộ dữ liệu IndexedDB của bạn được giữ nguyên an toàn.'
                  : 'Ứng dụng đã được lưu đệm ngoại tuyến và có thể mở ngay cả khi mất kết nối Internet.'}
              </p>

              {needRefresh && (
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void updateServiceWorker(true)}
                    className="t-press min-h-[38px] rounded-xl bg-accent-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-accent-700"
                  >
                    Cập nhật ngay
                  </button>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="t-press min-h-[38px] rounded-xl px-3 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-200/70 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    Để sau
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleClose}
              aria-label="Đóng thông báo PWA"
              className="t-press flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-200/70 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
