import React, { createContext, useContext, useEffect, useState } from 'react';
import { en } from '../locales/en';
import { te } from '../locales/te';
import type { Language } from '../types/database';

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  t: typeof en;
  bi: (enText: string, teText: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => {
    const saved = localStorage.getItem('sg_fpo_lang');
    return saved === 'en' || saved === 'te' ? saved : 'te';
  });

  const setLang = (next: Language) => {
    setLangState(next);
    localStorage.setItem('sg_fpo_lang', next);
    document.documentElement.lang = next;
  };

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const toggleLang = () => setLang(lang === 'te' ? 'en' : 'te');
  const t = lang === 'te' ? te : en;
  const bi = (enText: string, teText: string) => (lang === 'te' ? teText || enText : enText || teText);

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t, bi }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}
