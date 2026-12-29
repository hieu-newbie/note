import { useEffect, useState } from 'react';

const SECURITY_PREFS_KEY = 'sotay_security_ui_prefs_v1';

export interface SecurityUiPreferences {
  /** Tùy chọn tự động khóa lại khi chuyển sang ghi chú khác (tải lại trang luôn tự khóa) */
  autoLockOnSwitch: boolean;
}

function loadSecurityPrefs(): SecurityUiPreferences {
  try {
    const raw = window.localStorage.getItem(SECURITY_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SecurityUiPreferences>;
      return {
        autoLockOnSwitch: Boolean(parsed.autoLockOnSwitch),
      };
    }
  } catch {
    // Bỏ qua nếu localStorage bị giới hạn
  }
  return { autoLockOnSwitch: false };
}

/**
 * Lưu duy nhất tùy chọn hành vi giao diện (boolean autoLockOnSwitch).
 * TUYỆT ĐỐI không lưu mật khẩu, mã PIN hay khóa giải mã vào localStorage.
 */
export function useSecurityPreferences() {
  const [prefs, setPrefs] = useState<SecurityUiPreferences>(loadSecurityPrefs);

  useEffect(() => {
    try {
      window.localStorage.setItem(SECURITY_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Bỏ qua lỗi ghi storage
    }
  }, [prefs]);

  const setAutoLockOnSwitch = (enabled: boolean) => {
    setPrefs((prev) => ({ ...prev, autoLockOnSwitch: enabled }));
  };

  return {
    autoLockOnSwitch: prefs.autoLockOnSwitch,
    setAutoLockOnSwitch,
  };
}
