import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  Eye,
  EyeOff,
  HardDrive,
  KeyRound,
  Loader2,
  Lock,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import {
  exportBackupJson,
  getStorageSummary,
  parseAndValidateBackupFile,
  restoreBackupData,
  type BackupPayload,
  type RestoreMode,
  type StorageSummary,
} from '../../services/backupService';
import { changeLockPasswordForAllNotes } from '../../services/noteCryptoService';
import type { ToastType } from '../../types/notebook';
import { formatFileSize, formatFullDateTime } from '../../utils/formatters';
import {
  BACKDROP_VARIANTS,
  MODAL_VARIANTS,
  SPRING_TAB,
} from '../../utils/motionPresets';

interface BackupRestoreModalProps {
  open: boolean;
  lockedNotesCount: number;
  unlockedNotesCount: number;
  autoLockOnSwitch: boolean;
  onChangeAutoLockOnSwitch: (enabled: boolean) => void;
  onLockAllUnlocked: () => void;
  onPasswordChanged: (newPassword: string) => void;
  onClose: () => void;
  onNotify: (message: string, type: ToastType) => void;
}

type SettingsTab = 'backup' | 'security';

export function BackupRestoreModal({
  open,
  lockedNotesCount,
  unlockedNotesCount,
  autoLockOnSwitch,
  onChangeAutoLockOnSwitch,
  onLockAllUnlocked,
  onPasswordChanged,
  onClose,
  onNotify,
}: BackupRestoreModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('backup');

  // Trạng thái Sao lưu / Khôi phục JSON
  const [summary, setSummary] = useState<StorageSummary | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [parsedBackup, setParsedBackup] = useState<BackupPayload | null>(null);
  const [parsedFileName, setParsedFileName] = useState('');
  const [parseError, setParseError] = useState<string | null>(null);
  const [restoreMode, setRestoreMode] = useState<RestoreMode>('merge');
  const [confirmReplace, setConfirmReplace] = useState(false);

  // Trạng thái Đổi mật khẩu khóa
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [changePassError, setChangePassError] = useState<string | null>(null);
  const [changingPass, setChangingPass] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const refreshSummary = async () => {
    setLoadingSummary(true);
    try {
      const next = await getStorageSummary();
      setSummary(next);
    } finally {
      setLoadingSummary(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setParsedBackup(null);
    setParsedFileName('');
    setParseError(null);
    setRestoreMode('merge');
    setConfirmReplace(false);
    setProgress(0);
    setProgressLabel('');
    setOldPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setChangePassError(null);
    void refreshSummary();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy && !changingPass) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, changingPass, onClose]);

  const handleExport = async () => {
    if (busy) return;
    setBusy(true);
    setProgress(5);
    setProgressLabel('Đang chuẩn bị dữ liệu...');
    try {
      const res = await exportBackupJson((pct, label) => {
        setProgress(pct);
        setProgressLabel(label);
      });
      onNotify(
        `Đã xuất tệp sao lưu ${res.filename} (${res.counts.notes} ghi chú, ${res.counts.attachments} tệp).`,
        'success'
      );
    } catch (err) {
      console.error(err);
      onNotify('Có lỗi khi tạo tệp sao lưu JSON.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleChooseImportFile = async (file: File) => {
    setParseError(null);
    setParsedBackup(null);
    setParsedFileName(file.name);
    setConfirmReplace(false);
    try {
      const payload = await parseAndValidateBackupFile(file);
      setParsedBackup(payload);
    } catch (err) {
      setParseError(
        err instanceof Error
          ? err.message
          : 'Không thể đọc hoặc xác thực cấu trúc tệp sao lưu.'
      );
    }
  };

  const handleRestore = async () => {
    if (!parsedBackup || busy) return;
    if (restoreMode === 'replace' && !confirmReplace) return;

    setBusy(true);
    setProgress(5);
    setProgressLabel('Đang bắt đầu khôi phục...');
    try {
      await restoreBackupData(parsedBackup, restoreMode, (pct, label) => {
        setProgress(pct);
        setProgressLabel(label);
      });
      await refreshSummary();
      onNotify(
        restoreMode === 'replace'
          ? 'Đã ghi đè toàn bộ dữ liệu từ bản sao lưu thành công!'
          : 'Đã gộp thêm dữ liệu từ bản sao lưu thành công!',
        'success'
      );
      setParsedBackup(null);
      setParsedFileName('');
      setConfirmReplace(false);
    } catch (err) {
      console.error(err);
      onNotify('Không thể khôi phục dữ liệu từ tệp sao lưu.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (changingPass) return;
    setChangePassError(null);

    if (!oldPassword) {
      setChangePassError('Vui lòng nhập mật khẩu khóa hiện tại.');
      return;
    }
    if (newPassword.length < 4) {
      setChangePassError('Mật khẩu mới phải có ít nhất 4 ký tự.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setChangePassError('Mật khẩu xác nhận không khớp.');
      return;
    }
    if (newPassword === oldPassword) {
      setChangePassError('Mật khẩu mới phải khác mật khẩu hiện tại.');
      return;
    }

    setChangingPass(true);
    try {
      const updatedCount = await changeLockPasswordForAllNotes(
        oldPassword,
        newPassword
      );
      onPasswordChanged(newPassword);
      setOldPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      onNotify(
        `Đã đổi mật khẩu và mã hóa lại an toàn ${updatedCount} ghi chú đang khóa!`,
        'success'
      );
    } catch (err) {
      setChangePassError(
        err instanceof Error
          ? err.message
          : 'Không thể đổi mật khẩu khóa. Vui lòng thử lại.'
      );
    } finally {
      setChangingPass(false);
    }
  };

  const usagePercent =
    summary &&
    summary.browserUsageBytes !== null &&
    summary.browserQuotaBytes &&
    summary.browserQuotaBytes > 0
      ? Math.min(
          100,
          Math.max(
            1,
            Math.round(
              (summary.browserUsageBytes / summary.browserQuotaBytes) * 100
            )
          )
        )
      : null;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="backup-modal-title"
          variants={BACKDROP_VARIANTS}
          initial="initial"
          animate="animate"
          exit="exit"
          className="glass-backdrop fixed inset-0 z-[60] flex items-center justify-center p-4"
          onClick={() => {
            if (!busy && !changingPass) onClose();
          }}
        >
          <motion.div
            variants={MODAL_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            className="glass-modal max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl p-6 text-stone-900 dark:text-zinc-100"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-600 text-white shadow-sm">
                  <Settings className="h-5 w-5" />
                </span>
                <div>
                  <h2
                    id="backup-modal-title"
                    className="text-base font-extrabold"
                  >
                    Cài đặt, Bảo mật &amp; Sao lưu
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-zinc-400">
                    Quản lý sao lưu JSON cục bộ và mã hóa AES-256-GCM trên thiết
                    bị
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={busy || changingPass}
                onClick={onClose}
                aria-label="Đóng"
                className="t-press flex h-10 w-10 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-200/70 disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Thanh chuyển Tab bằng layoutId */}
            <div
              role="tablist"
              aria-label="Mục cài đặt"
              className="mt-5 grid grid-cols-2 rounded-2xl bg-stone-200/70 p-1 dark:bg-zinc-900/90"
            >
              {(
                [
                  {
                    id: 'backup' as const,
                    label: 'Sao lưu & Khôi phục',
                    icon: Database,
                  },
                  {
                    id: 'security' as const,
                    label: `Bảo mật & Khóa (${lockedNotesCount})`,
                    icon: ShieldCheck,
                  },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors ${
                      active
                        ? 'text-stone-900 dark:text-zinc-50'
                        : 'text-stone-600 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="settings-tab-indicator"
                        transition={SPRING_TAB}
                        className="absolute inset-0 rounded-xl bg-white shadow-sm dark:bg-zinc-800"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1.5">
                      <Icon className="h-3.5 w-3.5" />
                      <span>{tab.label}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* TAB 1: SAO LƯU & KHÔI PHỤC JSON */}
            {activeTab === 'backup' && (
              <div className="mt-5">
                <section className="rounded-2xl border border-stone-200/80 bg-stone-50/90 p-4 dark:border-zinc-800 dark:bg-zinc-900/70">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-zinc-300">
                      <HardDrive className="h-4 w-4 text-accent-600 dark:text-accent-400" />
                      Dung lượng lưu trữ cục bộ
                    </span>
                    {loadingSummary ? (
                      <Loader2 className="h-4 w-4 animate-spin text-stone-400" />
                    ) : (
                      summary && (
                        <span className="text-xs font-extrabold text-accent-700 dark:text-accent-300">
                          ~{formatFileSize(summary.estimatedDbBytes)}
                        </span>
                      )
                    )}
                  </div>

                  {summary && (
                    <>
                      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-xl bg-white px-2 py-2 shadow-sm dark:bg-zinc-800/80">
                          <p className="text-lg font-extrabold">
                            {summary.folderCount}
                          </p>
                          <p className="text-[11px] text-stone-500 dark:text-zinc-400">
                            Thư mục
                          </p>
                        </div>
                        <div className="rounded-xl bg-white px-2 py-2 shadow-sm dark:bg-zinc-800/80">
                          <p className="text-lg font-extrabold">
                            {summary.noteCount}
                          </p>
                          <p className="text-[11px] text-stone-500 dark:text-zinc-400">
                            Ghi chú
                          </p>
                        </div>
                        <div className="rounded-xl bg-white px-2 py-2 shadow-sm dark:bg-zinc-800/80">
                          <p className="text-lg font-extrabold">
                            {summary.attachmentCount}
                          </p>
                          <p className="text-[11px] text-stone-500 dark:text-zinc-400">
                            Ảnh &amp; Tệp
                          </p>
                        </div>
                      </div>

                      {summary.browserUsageBytes !== null &&
                        summary.browserQuotaBytes !== null && (
                          <div className="mt-3">
                            <div className="flex justify-between text-[11px] text-stone-500 dark:text-zinc-400">
                              <span>
                                Trình duyệt đang dùng:{' '}
                                {formatFileSize(summary.browserUsageBytes)}
                              </span>
                              <span>
                                Hạn mức ước tính:{' '}
                                {formatFileSize(summary.browserQuotaBytes)}
                              </span>
                            </div>
                            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-zinc-800">
                              <div
                                className="h-full rounded-full bg-accent-600 transition-all"
                                style={{ width: `${usagePercent ?? 2}%` }}
                              />
                            </div>
                          </div>
                        )}
                    </>
                  )}
                </section>

                {(busy || progress === 100) && progressLabel && (
                  <div className="mt-4 rounded-2xl border border-accent-200 bg-accent-50/70 p-3.5 dark:border-accent-500/30 dark:bg-accent-500/10">
                    <div className="flex items-center justify-between text-xs font-semibold text-accent-700 dark:text-accent-300">
                      <span>{progressLabel}</span>
                      <span>{progress}%</span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-accent-200/70 dark:bg-zinc-800">
                      <div
                        className="h-full rounded-full bg-accent-600 transition-all duration-200"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="mt-5 rounded-2xl border border-stone-200/85 bg-white/80 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold">
                        Xuất tệp sao lưu toàn bộ
                      </h3>
                      <p className="mt-0.5 text-xs text-stone-500 dark:text-zinc-400">
                        Tạo tệp <code>notehub-backup-YYYY-MM-DD.json</code>. Các
                        ghi chú đang khóa được giữ nguyên trạng thái mã hóa an
                        toàn.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleExport()}
                      className="t-press flex min-h-[44px] items-center gap-2 rounded-2xl bg-accent-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-accent-700 disabled:opacity-50"
                    >
                      {busy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Download className="h-4 w-4" />
                      )}
                      <span>Xuất sao lưu (.json)</span>
                    </button>
                  </div>
                </div>

                <div className="mt-4 rounded-2xl border border-stone-200/85 bg-white/80 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold">
                        Khôi phục từ tệp sao lưu
                      </h3>
                      <p className="mt-0.5 text-xs text-stone-500 dark:text-zinc-400">
                        Giữ nguyên trạng thái mã hóa của ghi chú khóa để mở lại
                        bằng mật khẩu cũ.
                      </p>
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (file) void handleChooseImportFile(file);
                      }}
                    />

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => fileInputRef.current?.click()}
                      className="t-press flex min-h-[44px] items-center gap-2 rounded-2xl border border-stone-200 bg-white px-4 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
                    >
                      <Upload className="h-4 w-4" />
                      <span>Chọn tệp .json</span>
                    </button>
                  </div>

                  {parseError && (
                    <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <p>{parseError}</p>
                    </div>
                  )}

                  {parsedBackup && (
                    <div className="mt-4 space-y-4 border-t border-stone-200/80 pt-4 dark:border-zinc-800">
                      <div className="flex items-start gap-2.5 rounded-2xl bg-emerald-50/90 p-3 text-xs text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                        <div>
                          <p className="font-bold">
                            Tệp hợp lệ: {parsedFileName}
                          </p>
                          <p className="mt-0.5 opacity-90">
                            Gồm {parsedBackup.folders.length} thư mục,{' '}
                            {parsedBackup.notes.length} ghi chú (
                            {
                              parsedBackup.notes.filter((n) => n.isLocked)
                                .length
                            }{' '}
                            ghi chú khóa) và {parsedBackup.attachments.length}{' '}
                            ảnh/tài liệu (tạo lúc{' '}
                            {formatFullDateTime(
                              new Date(parsedBackup.exportedAt).getTime() ||
                                Date.now()
                            )}
                            ).
                          </p>
                        </div>
                      </div>

                      <div className="grid gap-2 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => {
                            setRestoreMode('merge');
                            setConfirmReplace(false);
                          }}
                          className={`t-press rounded-2xl border p-3 text-left transition ${
                            restoreMode === 'merge'
                              ? 'border-accent-500 bg-accent-50/70 ring-1 ring-accent-500 dark:bg-accent-500/15'
                              : 'border-stone-200 hover:bg-stone-50 dark:border-zinc-700 dark:hover:bg-zinc-800/60'
                          }`}
                        >
                          <p className="text-xs font-extrabold">
                            Gộp thêm (Merge)
                          </p>
                          <p className="mt-1 text-[11px] text-stone-500 dark:text-zinc-400">
                            Giữ nguyên dữ liệu hiện có, chỉ bổ sung hoặc cập
                            nhật mục trùng mã.
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => setRestoreMode('replace')}
                          className={`t-press rounded-2xl border p-3 text-left transition ${
                            restoreMode === 'replace'
                              ? 'border-rose-500 bg-rose-50/70 ring-1 ring-rose-500 dark:bg-rose-950/40'
                              : 'border-stone-200 hover:bg-stone-50 dark:border-zinc-700 dark:hover:bg-zinc-800/60'
                          }`}
                        >
                          <p className="text-xs font-extrabold text-rose-700 dark:text-rose-400">
                            Ghi đè toàn bộ (Replace)
                          </p>
                          <p className="mt-1 text-[11px] text-stone-500 dark:text-zinc-400">
                            Xóa toàn bộ sổ tay hiện tại trên máy và thay bằng
                            bản sao lưu.
                          </p>
                        </button>
                      </div>

                      {restoreMode === 'replace' && (
                        <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-rose-300 bg-rose-50/90 p-3.5 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
                          <input
                            type="checkbox"
                            checked={confirmReplace}
                            onChange={(e) =>
                              setConfirmReplace(e.target.checked)
                            }
                            className="mt-0.5 h-4 w-4 shrink-0 accent-rose-600"
                          />
                          <span className="leading-relaxed">
                            <ShieldAlert className="mr-1 inline h-4 w-4 align-text-bottom" />
                            Tôi hiểu rằng thao tác{' '}
                            <strong>Ghi đè toàn bộ</strong> sẽ xóa vĩnh viễn mọi
                            ghi chú, ảnh và tài liệu hiện có trên thiết bị này
                            để thay thế bằng tệp sao lưu.
                          </span>
                        </label>
                      )}

                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={
                            busy ||
                            (restoreMode === 'replace' && !confirmReplace)
                          }
                          onClick={() => void handleRestore()}
                          className={`t-press min-h-[44px] rounded-2xl px-5 py-2 text-xs font-bold text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-45 ${
                            restoreMode === 'replace'
                              ? 'bg-rose-600 hover:bg-rose-700'
                              : 'bg-accent-600 hover:bg-accent-700'
                          }`}
                        >
                          {restoreMode === 'replace'
                            ? 'Xác nhận ghi đè toàn bộ'
                            : 'Tiến hành gộp dữ liệu'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: BẢO MẬT & KHÓA CỤC BỘ */}
            {activeTab === 'security' && (
              <div className="mt-5 space-y-4">
                {/* Trạng thái mã hóa cục bộ */}
                <section className="rounded-2xl border border-stone-200/80 bg-stone-50/90 p-4 dark:border-zinc-800 dark:bg-zinc-900/70">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-600/12 text-accent-600 dark:bg-accent-500/20 dark:text-accent-300">
                        <Lock className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="text-sm font-bold">
                          {lockedNotesCount} ghi chú đang được mã hóa
                        </p>
                        <p className="text-xs text-stone-500 dark:text-zinc-400">
                          Web Crypto PBKDF2 SHA-256 (150.000 vòng) + AES-256-GCM
                        </p>
                      </div>
                    </div>

                    {unlockedNotesCount > 0 && (
                      <button
                        type="button"
                        onClick={onLockAllUnlocked}
                        className="t-press flex min-h-[38px] items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        <span>Khóa ngay ({unlockedNotesCount} đang mở)</span>
                      </button>
                    )}
                  </div>
                </section>

                {/* Tùy chọn tự động khóa lại */}
                <div className="rounded-2xl border border-stone-200/85 bg-white/80 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
                  <label className="flex cursor-pointer items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-bold">
                        Tự động khóa khi chuyển sang ghi chú khác
                      </p>
                      <p className="mt-0.5 text-xs text-stone-500 dark:text-zinc-400">
                        Khi bật, ghi chú đã mở sẽ lập tức khóa lại ngay khi bạn
                        chọn ghi chú khác. (Tải lại trang luôn tự động khóa mọi
                        ghi chú).
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={autoLockOnSwitch}
                      onChange={(e) =>
                        onChangeAutoLockOnSwitch(e.target.checked)
                      }
                      className="h-5 w-5 shrink-0 cursor-pointer accent-accent-600"
                    />
                  </label>
                </div>

                {/* Đổi mật khẩu khóa toàn bộ ghi chú */}
                <div className="rounded-2xl border border-stone-200/85 bg-white/80 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold">Đổi mật khẩu khóa</h3>
                      <p className="mt-0.5 text-xs text-stone-500 dark:text-zinc-400">
                        Giải mã bằng mật khẩu cũ và mã hóa lại toàn bộ ghi chú
                        đang khóa bằng mật khẩu mới.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowPasswords((p) => !p)}
                      aria-label={
                        showPasswords ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'
                      }
                      className="t-press flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                    >
                      {showPasswords ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  {lockedNotesCount === 0 ? (
                    <p className="mt-3 rounded-xl bg-stone-100/80 px-3.5 py-2.5 text-xs text-stone-500 dark:bg-zinc-800/70 dark:text-zinc-400">
                      Bạn chưa có ghi chú nào đang khóa. Hãy bấm biểu tượng ổ
                      khóa trên thanh công cụ của bất kỳ ghi chú nào để đặt mật
                      khẩu lần đầu.
                    </p>
                  ) : (
                    <form
                      onSubmit={handleChangePassword}
                      className="mt-4 space-y-3"
                    >
                      <div>
                        <label
                          htmlFor="old-lock-password"
                          className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-zinc-400"
                        >
                          Mật khẩu hiện tại
                        </label>
                        <div className="relative">
                          <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                          <input
                            id="old-lock-password"
                            type={showPasswords ? 'text' : 'password'}
                            autoComplete="current-password"
                            value={oldPassword}
                            onChange={(e) => {
                              setOldPassword(e.target.value);
                              setChangePassError(null);
                            }}
                            placeholder="Nhập mật khẩu khóa cũ..."
                            className="min-h-[42px] w-full rounded-xl border border-stone-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-accent-500 focus:ring-2 focus:ring-accent-500/20 dark:border-zinc-700 dark:bg-zinc-900"
                          />
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="new-lock-password"
                            className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-zinc-400"
                          >
                            Mật khẩu mới
                          </label>
                          <input
                            id="new-lock-password"
                            type={showPasswords ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={newPassword}
                            onChange={(e) => {
                              setNewPassword(e.target.value);
                              setChangePassError(null);
                            }}
                            placeholder="Tối thiểu 4 ký tự..."
                            className="min-h-[42px] w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-accent-500 focus:ring-2 focus:ring-accent-500/20 dark:border-zinc-700 dark:bg-zinc-900"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="confirm-new-lock-password"
                            className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-zinc-400"
                          >
                            Xác nhận mật khẩu mới
                          </label>
                          <input
                            id="confirm-new-lock-password"
                            type={showPasswords ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={confirmNewPassword}
                            onChange={(e) => {
                              setConfirmNewPassword(e.target.value);
                              setChangePassError(null);
                            }}
                            placeholder="Nhập lại mật khẩu mới..."
                            className="min-h-[42px] w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-accent-500 focus:ring-2 focus:ring-accent-500/20 dark:border-zinc-700 dark:bg-zinc-900"
                          />
                        </div>
                      </div>

                      {changePassError && (
                        <p
                          role="alert"
                          className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
                        >
                          {changePassError}
                        </p>
                      )}

                      <div className="flex justify-end pt-1">
                        <button
                          type="submit"
                          disabled={changingPass}
                          className="t-press flex min-h-[42px] items-center gap-2 rounded-xl bg-accent-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-accent-700 disabled:opacity-50"
                        >
                          {changingPass ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              <span>Đang mã hóa lại...</span>
                            </>
                          ) : (
                            <>
                              <KeyRound className="h-4 w-4" />
                              <span>Đổi mật khẩu khóa</span>
                            </>
                          )}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
