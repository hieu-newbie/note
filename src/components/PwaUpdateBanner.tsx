import { useRegisterSW } from 'virtual:pwa-register/react';
import { RefreshCw, WifiOff, X } from 'lucide-react';

/**
 * Thông báo cập nhật PWA không xâm lấn:
 * - Khi có phiên bản mới: hiện toast góc màn hình với nút "Cập nhật ngay".
 * - Tuyệt đối không xóa hay đụng vào dữ liệu IndexedDB khi cập nhật Service Worker.
 */
export function PwaUpdateBanner() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(error) {
      console.error('Lỗi đăng ký Service Worker:', error);
    },
  });

  if (!offlineReady && !needRefresh) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 max-w-sm animate-slide-up sm:bottom-6 sm:left-6"
    >
      <div className="flex items-start gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
            needRefresh
              ? 'bg-accent-50 text-accent-600 dark:bg-accent-500/15 dark:text-accent-500'
              : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
          }`}
        >
          {needRefresh ? (
            <RefreshCw className="h-4 w-4" />
          ) : (
            <WifiOff className="h-4 w-4" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            {needRefresh
              ? 'Đã có phiên bản mới'
              : 'Sẵn sàng dùng ngoại tuyến'}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-stone-500 dark:text-zinc-400">
            {needRefresh
              ? 'Cập nhật ngay để nhận cải tiến mới nhất. Toàn bộ ghi chú và ảnh trong máy vẫn được giữ nguyên.'
              : 'Ứng dụng đã lưu bộ nhớ đệm và có thể mở bình thường khi tắt mạng.'}
          </p>

          {needRefresh && (
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => void updateServiceWorker(true)}
                className="min-h-[36px] rounded-xl bg-accent-600 px-3.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-accent-700"
              >
                Cập nhật ngay
              </button>
              <button
                type="button"
                onClick={() => setNeedRefresh(false)}
                className="min-h-[36px] rounded-xl border border-stone-200 px-3 text-xs font-medium text-stone-600 hover:bg-stone-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Để sau
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setOfflineReady(false);
            setNeedRefresh(false);
          }}
          aria-label="Đóng thông báo"
          className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
