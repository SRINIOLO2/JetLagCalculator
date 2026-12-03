export type ThemeMode = 'system' | 'dark' | 'light' | 'eink';

export interface AppSettings {
  demoMode: boolean;
  showAdvancedOptions: boolean;
  themeMode: ThemeMode;
  autoCircadianTheme: boolean;
  installPromptDismissed: boolean;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  demoMode: false,
  showAdvancedOptions: false,
  themeMode: 'system',
  autoCircadianTheme: false,
  installPromptDismissed: false,
};

const SETTINGS_STORAGE_KEY = 'chrono_healer_settings_v3';

function getStorage(): Storage | null {
  if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
    return globalThis.localStorage;
  }
  return null;
}

export function loadAppSettings(): AppSettings {
  const storage = getStorage();
  if (!storage) return { ...DEFAULT_APP_SETTINGS };
  try {
    const raw = storage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_APP_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const validTheme: ThemeMode =
      parsed.themeMode === 'dark' ||
      parsed.themeMode === 'light' ||
      parsed.themeMode === 'eink' ||
      parsed.themeMode === 'system'
        ? parsed.themeMode
        : 'system';
    return {
      demoMode: Boolean(parsed.demoMode),
      showAdvancedOptions: Boolean(parsed.showAdvancedOptions),
      themeMode: validTheme,
      autoCircadianTheme: Boolean(parsed.autoCircadianTheme),
      installPromptDismissed: Boolean(parsed.installPromptDismissed),
    };
  } catch {
    return { ...DEFAULT_APP_SETTINGS };
  }
}

export function saveAppSettings(settings: AppSettings): AppSettings {
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore quota or private-mode errors
    }
  }
  return settings;
}

export function resetAppSettings(): AppSettings {
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(SETTINGS_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
  return { ...DEFAULT_APP_SETTINGS };
}
