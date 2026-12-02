import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export const USER_SETTINGS_STORAGE_KEY = "tripin_user_settings";
export const LANGUAGE_CHANGED_EVENT = "tripin:language-changed";

export function readStoredLanguage() {
  try {
    const raw = localStorage.getItem(USER_SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.language === "English" || parsed?.language === "Bahasa Indonesia") {
        return parsed.language;
      }
    }
  } catch {
    // Ignore storage read errors in restricted environments
  }
  return "Bahasa Indonesia";
}

function applyDocumentLang(language) {
  if (typeof document !== "undefined" && document.documentElement) {
    document.documentElement.lang = language === "English" ? "en" : "id";
  }
}

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(readStoredLanguage);

  const setLanguage = useCallback((nextLang) => {
    const normalized = nextLang === "English" ? "English" : "Bahasa Indonesia";
    setLanguageState(normalized);
    applyDocumentLang(normalized);
    try {
      const raw = localStorage.getItem(USER_SETTINGS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) || {} : {};
      localStorage.setItem(
        USER_SETTINGS_STORAGE_KEY,
        JSON.stringify({ ...parsed, language: normalized }),
      );
      window.dispatchEvent(new Event(LANGUAGE_CHANGED_EVENT));
      window.dispatchEvent(new Event("storage"));
    } catch {
      // Ignore storage write failure
    }
  }, []);

  useEffect(() => {
    const sync = () => {
      const next = readStoredLanguage();
      setLanguageState(next);
      applyDocumentLang(next);
    };
    sync();
    window.addEventListener(LANGUAGE_CHANGED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(LANGUAGE_CHANGED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const value = useMemo(() => {
    const isEn = language === "English";
    return {
      language,
      isEn,
      locale: isEn ? "en-US" : "id-ID",
      t: (idText, enText) => (isEn && enText !== undefined ? enText : idText),
      setLanguage,
    };
  }, [language, setLanguage]);

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (ctx) return ctx;
  const language = readStoredLanguage();
  const isEn = language === "English";
  return {
    language,
    isEn,
    locale: isEn ? "en-US" : "id-ID",
    t: (idText, enText) => (isEn && enText !== undefined ? enText : idText),
    setLanguage: () => {},
  };
}
