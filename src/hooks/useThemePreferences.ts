import { useEffect, useState } from 'react';
import type { AccentColor, ThemeMode } from '../types/notebook';

const STORAGE_KEY = 'sotay_theme_preferences_v2';

interface StoredTheme {
  mode: ThemeMode;
  accent: AccentColor;
}

const VALID_ACCENTS: AccentColor[] = ['indigo', 'teal', 'amber', 'violet'];

function loadInitialPreferences(): StoredTheme {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredTheme>;
      const mode: ThemeMode = parsed.mode === 'dark' ? 'dark' : 'light';
      const accent: AccentColor =
        parsed.accent && VALID_ACCENTS.includes(parsed.accent)
          ? parsed.accent
          : 'indigo';
      return { mode, accent };
    }
  } catch {
    // Bỏ qua nếu localStorage bị giới hạn bởi chế độ riêng tư
  }

  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  return {
    mode: prefersDark ? 'dark' : 'light',
    accent: 'indigo',
  };
}

export function useThemePreferences() {
  const [prefs, setPrefs] = useState<StoredTheme>(loadInitialPreferences);

  useEffect(() => {
    const root = document.documentElement;
    if (prefs.mode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.setAttribute('data-accent', prefs.accent);

    // Cập nhật động thẻ <meta name="theme-color"> theo chế độ Sáng/Tối
    const themeColor = prefs.mode === 'dark' ? '#0d0d11' : '#f4f1ea';
    let metaTheme = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]'
    );
    if (!metaTheme) {
      metaTheme = document.createElement('meta');
      metaTheme.name = 'theme-color';
      document.head.appendChild(metaTheme);
    }
    metaTheme.content = themeColor;

    const metaAppleBar = document.querySelector<HTMLMetaElement>(
      'meta[name="apple-mobile-web-app-status-bar-style"]'
    );
    if (metaAppleBar) {
      metaAppleBar.content =
        prefs.mode === 'dark' ? 'black-translucent' : 'default';
    }

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Bỏ qua lỗi ghi storage
    }
  }, [prefs]);

  const toggleMode = () => {
    const root = document.documentElement;
    const prefersReduced = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (!prefersReduced) {
      root.classList.add('theme-transitioning');
      window.setTimeout(() => {
        root.classList.remove('theme-transitioning');
      }, 250);
    }

    setPrefs((prev) => ({
      ...prev,
      mode: prev.mode === 'dark' ? 'light' : 'dark',
    }));
  };

  const setAccent = (accent: AccentColor) => {
    const root = document.documentElement;
    const prefersReduced = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (!prefersReduced) {
      root.classList.add('theme-transitioning');
      window.setTimeout(() => {
        root.classList.remove('theme-transitioning');
      }, 240);
    }

    setPrefs((prev) => ({ ...prev, accent }));
  };

  return {
    mode: prefs.mode,
    accent: prefs.accent,
    toggleMode,
    setAccent,
  };
}
