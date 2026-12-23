import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  HardDrive,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import {
  estimateStorageUsage,
  exportFullBackupJson,
  importBackupData,
  validateBackupFile,
  type BackupPayload,
  type StorageStats,
} from '../utils/backupRestore';
import { formatFileSize, formatFullDateTime } from '../utils/format';

interface BackupRestoreModalProps {
  open: boolean;
  onClose: () => void;
  onNotify: (message: string, type: 'success' | 'error' | 'info') => void;
}

export function BackupRestoreModal({
  open,
  onClose,
  onNotify,
}: BackupRestoreModalProps) {
  const [stats, setStats] = useState<StorageStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);

  // Tiến trình xuất / nhập
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');

  // Dữ liệu tệp .json chờ nhập
  const [parsedBackup, setParsedBackup] = useState<BackupPayload | null>(null);
  const [selectedFileName, setSelectedFileName] = useState('');
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [confirmReplaceChecked, setConfirmReplaceChecked] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const refreshStats = async () => {
    setLoadingStats(true);
    try {
      const next = await estimateStorageUsage();
      setStats(next);
    } finally {
      setLoadingStats(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setParsedBackup(null);
    setSelectedFileName('');
    setImportMode('merge');
    setConfirmReplaceChecked(false);
    setImportError(null);
    setProgress(0);
    setStatusText('');
    void refreshStats();
  }, [open]);

  if (!open) return null;

  const handleExport = async () => {
    try {
      setBusy(true);
      setProgress(5);
      setStatusText('Đang chuẩn bị dữ liệu sao lưu...');
      const filename = await exportFullBackupJson((pct, label) => {
        setProgress(pct);
        setStatusText(label);
      });
      onNotify(`Đã xuất tệp sao lưu ${filename}`, 'success');
    } catch (err) {
      console.error(err);
      onNotify('Có lỗi khi xuất tệp sao lưu JSON.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSelectBackupFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImportError(null);
    setParsedBackup(null);
    setConfirmReplaceChecked(false);

    try {
      const validPayload = await validateBackupFile(file);
      setParsedBackup(validPayload);
      setSelectedFileName(file.name);
    } catch (err) {
      setImportError(
        err instanceof Error
          ? err.message
          : 'Không thể đọc tệp sao lưu. Vui lòng kiểm tra lại.'
      );
    }
  };

  const handleExecuteImport = async () => {
    if (!parsedBackup) return;
    if (importMode === 'replace' && !confirmReplaceChecked) {
      setImportError(
        'Vui lòng tích vào ô xác nhận trước khi ghi đè toàn bộ dữ liệu hiện tại.'
      );
      return;
    }

    try {
      setBusy(true);
      setImportError(null);
      setProgress(5);
      await importBackupData(parsedBackup, importMode, (pct, label) => {
        setProgress(pct);
        setStatusText(label);
      });
      await refreshStats();
      setParsedBackup(null);
      setSelectedFileName('');
      setConfirmReplaceChecked(false);
      onNotify(
        importMode === 'merge'
          ? 'Đã gộp dữ liệu sao lưu thành công!'
          : 'Đã khôi phục (ghi đè) toàn bộ dữ liệu thành công!',
        'success'
      );
    } catch (err) {
      console.error(err);
      setImportError(
        err instanceof Error
          ? err.message
          : 'Không thể nhập tệp sao lưu vào IndexedDB.'
      );
      onNotify('Nhập dữ liệu sao lưu thất bại.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
      onClick={() => !busy && onClose()}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-xl animate-slide-up flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-200 px-6 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-50 text-accent-600 dark:bg-accent-500/15 dark:text-accent-500">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="backup-modal-title"
                className="text-base font-bold text-stone-900 dark:text-zinc-100"
              >
                Sao lưu & Khôi phục dữ liệu
              </h2>
              <p className="text-xs text-stone-500 dark:text-zinc-400">
                Đồng bộ thủ công giữa các máy qua tệp .json hoàn toàn cục bộ
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 disabled:opacity-40 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Nội dung cuộn */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Thẻ thống kê dung lượng đang dùng trên thiết bị */}
          <div className="rounded-2xl border border-stone-200/90 bg-stone-50/80 p-4 dark:border-zinc-800 dark:bg-zinc-950/60">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                <HardDrive className="h-4 w-4 text-accent-600 dark:text-accent-500" />
                <span>Dung lượng ước tính trên thiết bị</span>
              </div>
              {loadingStats && (
                <Loader2 className="h-4 w-4 animate-spin text-stone-400" />
              )}
            </div>

            {stats && (
              <>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-white p-2.5 shadow-sm dark:bg-zinc-900">
                    <p className="text-lg font-bold text-stone-900 dark:text-zinc-100">
                      {stats.folderCount}
                    </p>
                    <p className="text-[11px] text-stone-500 dark:text-zinc-400">
                      Thư mục
                    </p>
                  </div>
                  <div className="rounded-xl bg-white p-2.5 shadow-sm dark:bg-zinc-900">
                    <p className="text-lg font-bold text-stone-900 dark:text-zinc-100">
                      {stats.noteCount}
                    </p>
                    <p className="text-[11px] text-stone-500 dark:text-zinc-400">
                      Ghi chú
                    </p>
                  </div>
                  <div className="rounded-xl bg-white p-2.5 shadow-sm dark:bg-zinc-900">
                    <p className="text-lg font-bold text-stone-900 dark:text-zinc-100">
                      {stats.attachmentCount}
                    </p>
                    <p className="text-[11px] text-stone-500 dark:text-zinc-400">
                      Ảnh & Tệp
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600 dark:text-zinc-400">
                  <span>
                    Dữ liệu sổ tay:{' '}
                    <strong className="text-stone-900 dark:text-zinc-100">
                      {formatFileSize(stats.appBytes)}
                    </strong>
                  </span>
                  {stats.browserQuotaBytes && (
                    <span>
                      Hạn mức trình duyệt:{' '}
                      <strong className="text-stone-900 dark:text-zinc-100">
                        {formatFileSize(stats.browserQuotaBytes)}
                      </strong>
                    </span>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Thanh tiến trình khi đang đóng gói / khôi phục */}
          {busy && (
            <div className="rounded-2xl border border-accent-200 bg-accent-50/70 p-4 dark:border-accent-500/30 dark:bg-accent-500/10">
              <div className="flex items-center justify-between text-xs font-semibold text-accent-700 dark:text-zinc-100">
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {statusText || 'Đang xử lý...'}
                </span>
                <span>{progress}%</span>
              </div>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/80 dark:bg-zinc-800">
                <div
                  className="h-full rounded-full bg-accent-600 transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {/* Phần 1: Xuất dữ liệu (.json) */}
          <div className="rounded-2xl border border-stone-200 p-4 dark:border-zinc-800">
            <h3 className="text-sm font-bold text-stone-900 dark:text-zinc-100">
              1. Xuất bản sao lưu (.json)
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-stone-500 dark:text-zinc-400">
              Đóng gói toàn bộ thư mục, ghi chú, hình ảnh và tệp PDF/DOCX đính
              kèm thành 1 tệp duy nhất để chuyển sang máy tính hoặc trình duyệt
              khác.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={handleExport}
              className="mt-3 flex min-h-[42px] items-center gap-2 rounded-xl bg-accent-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-accent-700 active:scale-[0.98] disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              <span>Xuất dữ liệu (.json)</span>
            </button>
          </div>

          {/* Phần 2: Nhập dữ liệu (.json) */}
          <div className="rounded-2xl border border-stone-200 p-4 dark:border-zinc-800">
            <h3 className="text-sm font-bold text-stone-900 dark:text-zinc-100">
              2. Nhập dữ liệu từ bản sao lưu (.json)
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-stone-500 dark:text-zinc-400">
              Hệ thống sẽ kiểm tra cấu trúc tệp trước khi nạp. Bạn có thể chọn
              gộp thêm hoặc ghi đè toàn bộ.
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleSelectBackupFile}
              className="hidden"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 flex min-h-[42px] items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              <Upload className="h-4 w-4" />
              <span>Chọn tệp sao lưu .json</span>
            </button>

            {importError && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{importError}</span>
              </div>
            )}

            {/* Xem trước tệp sao lưu hợp lệ & chọn chế độ Merge / Replace */}
            {parsedBackup && (
              <div className="mt-4 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/25">
                <div className="flex items-start gap-2 text-xs text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">
                      Tệp hợp lệ: {selectedFileName}
                    </p>
                    <p className="mt-0.5 opacity-85">
                      Gồm {parsedBackup.folders.length} thư mục,{' '}
                      {parsedBackup.notes.length} ghi chú và{' '}
                      {parsedBackup.attachments.length} ảnh/tệp • Xuất lúc{' '}
                      {formatFullDateTime(
                        new Date(parsedBackup.exportedAt).getTime()
                      )}
                    </p>
                  </div>
                </div>

                {/* Chọn chế độ nhập */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      setImportMode('merge');
                      setConfirmReplaceChecked(false);
                      setImportError(null);
                    }}
                    className={`rounded-xl border p-3 text-left transition-all ${
                      importMode === 'merge'
                        ? 'border-accent-500 bg-white ring-2 ring-accent-500/20 dark:bg-zinc-900'
                        : 'border-stone-200 bg-white/70 dark:border-zinc-700 dark:bg-zinc-900/60'
                    }`}
                  >
                    <p className="text-xs font-bold text-stone-900 dark:text-zinc-100">
                      Gộp thêm (Merge)
                    </p>
                    <p className="mt-0.5 text-[11px] text-stone-500 dark:text-zinc-400">
                      Giữ nguyên ghi chú hiện có trên máy và thêm dữ liệu từ bản
                      sao lưu.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setImportMode('replace');
                      setImportError(null);
                    }}
                    className={`rounded-xl border p-3 text-left transition-all ${
                      importMode === 'replace'
                        ? 'border-rose-500 bg-white ring-2 ring-rose-500/20 dark:bg-zinc-900'
                        : 'border-stone-200 bg-white/70 dark:border-zinc-700 dark:bg-zinc-900/60'
                    }`}
                  >
                    <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                      Ghi đè toàn bộ (Replace)
                    </p>
                    <p className="mt-0.5 text-[11px] text-stone-500 dark:text-zinc-400">
                      Xóa sạch dữ liệu cũ trên máy này và thay bằng bản sao lưu.
                    </p>
                  </button>
                </div>

                {/* Cảnh báo bắt buộc xác nhận khi chọn Replace */}
                {importMode === 'replace' && (
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/70 dark:bg-rose-950/60 dark:text-rose-300">
                    <input
                      type="checkbox"
                      checked={confirmReplaceChecked}
                      onChange={(e) => {
                        setConfirmReplaceChecked(e.target.checked);
                        if (e.target.checked) setImportError(null);
                      }}
                      className="mt-0.5 h-4 w-4 accent-rose-600"
                    />
                    <span>
                      <strong>Cảnh báo:</strong> Tôi hiểu rằng toàn bộ thư mục,
                      ghi chú và ảnh hiện tại trên trình duyệt này sẽ bị xóa
                      vĩnh viễn và thay thế bằng bản sao lưu.
                    </span>
                  </label>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setParsedBackup(null);
                      setSelectedFileName('');
                      setConfirmReplaceChecked(false);
                    }}
                    className="min-h-[38px] rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    disabled={
                      busy ||
                      (importMode === 'replace' && !confirmReplaceChecked)
                    }
                    onClick={handleExecuteImport}
                    className={`min-h-[38px] rounded-xl px-4 text-xs font-semibold text-white shadow-sm transition-all disabled:opacity-50 ${
                      importMode === 'replace'
                        ? 'bg-rose-600 hover:bg-rose-700'
                        : 'bg-accent-600 hover:bg-accent-700'
                    }`}
                  >
                    {importMode === 'replace'
                      ? 'Xác nhận ghi đè toàn bộ'
                      : 'Bắt đầu gộp dữ liệu'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
