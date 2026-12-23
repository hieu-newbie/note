import { useEffect, useState } from 'react';
import type { AccentColor, ThemeMode, ThemeSettings } from '../types';

const THEME_STORAGE_KEY = 'sotay_theme_settings';

const DEFAULT_THEME: ThemeSettings = {
  mode: 'light',
  accent: 'indigo',
};

/** Chỉ dùng localStorage để lưu cài đặt giao diện (Light/Dark + Accent color) */
function loadSavedTheme(): ThemeSettings {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return DEFAULT_THEME;
    const parsed = JSON.parse(raw) as Partial<ThemeSettings>;
    const mode: ThemeMode = parsed.mode === 'dark' ? 'dark' : 'light';
    const validAccents: AccentColor[] = ['indigo', 'teal', 'amber', 'violet'];
    const accent: AccentColor =
      parsed.accent && validAccents.includes(parsed.accent)
        ? parsed.accent
        : 'indigo';
    return { mode, accent };
  } catch {
    return DEFAULT_THEME;
  }
}

export function useTheme() {
  const [theme, setTheme] = useState<ThemeSettings>(loadSavedTheme);

  useEffect(() => {
    const root = document.documentElement;
    const isDark = theme.mode === 'dark';

    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.setAttribute('data-accent', theme.accent);

    // Cập nhật động <meta name="theme-color"> cho thanh trạng thái PWA theo Light/Dark mode
    const themeColorValue = isDark ? '#09090b' : '#fafaf9';
    let metaTheme = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]'
    );
    if (!metaTheme) {
      metaTheme = document.createElement('meta');
      metaTheme.name = 'theme-color';
      document.head.appendChild(metaTheme);
    }
    metaTheme.content = themeColorValue;

    const appleStatusBar = document.querySelector<HTMLMetaElement>(
      'meta[name="apple-mobile-web-app-status-bar-style"]'
    );
    if (appleStatusBar) {
      appleStatusBar.content = isDark ? 'black-translucent' : 'default';
    }

    try {
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(theme));
    } catch {
      // Bỏ qua nếu trình duyệt hạn chế bộ nhớ cài đặt
    }
  }, [theme]);

  const toggleMode = () => {
    setTheme((prev) => ({
      ...prev,
      mode: prev.mode === 'dark' ? 'light' : 'dark',
    }));
  };

  const setAccent = (accent: AccentColor) => {
    setTheme((prev) => ({ ...prev, accent }));
  };

  return {
    mode: theme.mode,
    accent: theme.accent,
    toggleMode,
    setAccent,
  };
}
