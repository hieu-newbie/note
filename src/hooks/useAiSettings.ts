import { useCallback, useState } from 'react';
import { DEFAULT_GEMINI_MODEL } from '../utils/ai';

const AI_KEY_STORAGE = 'sotay_gemini_api_key_v1';
const AI_MODEL_STORAGE = 'sotay_gemini_model_v1';

function readStoredApiKey(): string {
  try {
    return window.localStorage.getItem(AI_KEY_STORAGE) ?? '';
  } catch {
    return '';
  }
}

function readStoredModel(): string {
  try {
    const saved = window.localStorage.getItem(AI_MODEL_STORAGE)?.trim();
    return saved || DEFAULT_GEMINI_MODEL;
  } catch {
    return DEFAULT_GEMINI_MODEL;
  }
}

/**
 * Lưu cài đặt BYOK Gemini API Key & tên Model cục bộ trong `localStorage`.
 * Tuyệt đối KHÔNG lưu vào IndexedDB và KHÔNG xuất vào file Sao lưu JSON.
 */
export function useAiSettings() {
  const [apiKey, setApiKeyState] = useState<string>(readStoredApiKey);
  const [model, setModelState] = useState<string>(readStoredModel);

  const saveAiSettings = useCallback((nextKey: string, nextModel: string) => {
    const cleanKey = nextKey.trim();
    const cleanModel = nextModel.trim() || DEFAULT_GEMINI_MODEL;
    setApiKeyState(cleanKey);
    setModelState(cleanModel);
    try {
      if (cleanKey) {
        window.localStorage.setItem(AI_KEY_STORAGE, cleanKey);
      } else {
        window.localStorage.removeItem(AI_KEY_STORAGE);
      }
      window.localStorage.setItem(AI_MODEL_STORAGE, cleanModel);
    } catch {
      // Bỏ qua nếu trình duyệt hạn chế localStorage
    }
  }, []);

  const clearApiKey = useCallback(() => {
    setApiKeyState('');
    try {
      window.localStorage.removeItem(AI_KEY_STORAGE);
    } catch {
      // Bỏ qua lỗi storage
    }
  }, []);

  return {
    apiKey,
    model,
    hasApiKey: Boolean(apiKey.trim()),
    saveAiSettings,
    clearApiKey,
  };
}
