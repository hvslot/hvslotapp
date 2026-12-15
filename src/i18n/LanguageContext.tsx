import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { LangCode } from '../types/hvslot';
import { STOREFRONT_TRANSLATIONS, type StorefrontCopy } from './translations';

const LANG_STORAGE_KEY = 'hvslot_lang';
const LEGACY_LANG_STORAGE_KEY = 'hvslot_lang_pref_v1';

interface LanguageContextValue {
  lang: LangCode;
  setLang: (next: LangCode) => void;
  t: StorefrontCopy;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => undefined,
  t: STOREFRONT_TRANSLATIONS.en,
});

function isValidLang(val: string | null | undefined): val is LangCode {
  return val === 'en' || val === 'vi' || val === 'ko' || val === 'ja';
}

export function readInitialLanguage(fallback: LangCode = 'en'): LangCode {
  if (typeof window === 'undefined') return fallback;
  try {
    const urlLang = new URLSearchParams(window.location.search).get('lang');
    if (isValidLang(urlLang)) return urlLang;
  } catch {
    // Ignore URL parsing issues
  }
  try {
    const saved =
      localStorage.getItem(LANG_STORAGE_KEY) || localStorage.getItem(LEGACY_LANG_STORAGE_KEY);
    if (isValidLang(saved)) return saved;
  } catch {
    // Ignore storage restriction
  }
  return fallback;
}

export function LanguageProvider({
  initialLang,
  controlledLang,
  onLangChange,
  children,
}: {
  initialLang?: LangCode;
  controlledLang?: LangCode;
  onLangChange?: (next: LangCode) => void;
  children: ReactNode;
}) {
  const [internalLang, setInternalLang] = useState<LangCode>(() =>
    initialLang && isValidLang(initialLang) ? initialLang : readInitialLanguage('en')
  );

  const activeLang = controlledLang ?? internalLang;

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = activeLang;
    }
    try {
      localStorage.setItem(LANG_STORAGE_KEY, activeLang);
      localStorage.setItem(LEGACY_LANG_STORAGE_KEY, activeLang);
    } catch {
      // Ignore storage restriction
    }
  }, [activeLang]);

  const setLang = (next: LangCode) => {
    if (!isValidLang(next)) return;
    setInternalLang(next);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = next;
    }
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
      localStorage.setItem(LEGACY_LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage restriction
    }
    if (onLangChange) {
      onLangChange(next);
    }
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('lang', next);
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      } catch {
        // Ignore history restriction
      }
    }
  };

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang: activeLang,
      setLang,
      t: STOREFRONT_TRANSLATIONS[activeLang] || STOREFRONT_TRANSLATIONS.en,
    }),
    [activeLang]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
