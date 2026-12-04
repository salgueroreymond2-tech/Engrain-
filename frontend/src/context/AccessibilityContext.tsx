import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type Theme = 'light' | 'dark' | 'system';
export type TextSize = 'small' | 'normal' | 'large' | 'xlarge';

type Preferences = { theme: Theme; textSize: TextSize; highContrast: boolean; colorVision: boolean; reduceMotion: boolean };

const PREFERENCES_STORAGE_KEY = 'engrain-accessibility';
// Version 4 deliberately retires the inherited dark presentation in existing browser sessions.
const PREFERENCES_STORAGE_VERSION = 4;
const defaults: Preferences = { theme: 'light', textSize: 'normal', highContrast: false, colorVision: false, reduceMotion: false };

const readStoredPreferences = (): Preferences => {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFERENCES_STORAGE_KEY) || '{}');
    if (saved.version !== PREFERENCES_STORAGE_VERSION) return defaults;
    return { ...defaults, ...saved, theme: saved.theme ?? defaults.theme };
  } catch { return defaults; }
};

const Context = createContext<{ preferences: Preferences; update: (key: keyof Preferences, value: boolean | Theme | TextSize) => void; reset: () => void } | null>(null);

export const AccessibilityProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [preferences, setPreferences] = useState<Preferences>(readStoredPreferences);

  // This also covers state preserved by Vite Fast Refresh while updating an open development session.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PREFERENCES_STORAGE_KEY) || '{}');
      if (saved.version !== PREFERENCES_STORAGE_VERSION) setPreferences(defaults);
    } catch { setPreferences(defaults); }
  }, []);

  useEffect(() => {
    localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify({ ...preferences, version: PREFERENCES_STORAGE_VERSION }));
    const root = document.documentElement;
    root.dataset.theme = preferences.theme;
    root.dataset.textSize = preferences.textSize;
    root.toggleAttribute('data-high-contrast', preferences.highContrast);
    root.toggleAttribute('data-color-vision', preferences.colorVision);
    root.toggleAttribute('data-reduce-motion', preferences.reduceMotion);
  }, [preferences]);

  const value = useMemo(() => ({
    preferences,
    update: (key: keyof Preferences, value: boolean | Theme | TextSize) => setPreferences((current) => ({ ...current, [key]: value })),
    reset: () => setPreferences(defaults),
  }), [preferences]);

  return <Context.Provider value={value}>{children}</Context.Provider>;
};

export const useAccessibility = () => {
  const value = useContext(Context);
  if (!value) throw new Error('useAccessibility must be used within AccessibilityProvider');
  return value;
};
