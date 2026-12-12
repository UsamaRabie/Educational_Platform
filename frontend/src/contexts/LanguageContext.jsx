import React, { createContext, useContext, useState, useEffect } from 'react';
import { ar } from '../locales/ar.js';
import { en } from '../locales/en.js';

const LanguageContext = createContext();

export const LanguageProvider = ({ children }) => {
  const [lang, setLang] = useState(() => {
    return localStorage.getItem('alm_lang') || 'ar'; // Arabic is primary
  });

  const isRTL = lang === 'ar';

  useEffect(() => {
    localStorage.setItem('alm_lang', lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = isRTL ? 'rtl' : 'ltr';
  }, [lang, isRTL]);

  const toggleLanguage = () => {
    setLang((prev) => (prev === 'ar' ? 'en' : 'ar'));
  };

  const t = (key) => {
    const dictionary = lang === 'ar' ? ar : en;
    return dictionary[key] || key;
  };

  return (
    <LanguageContext.Provider value={{ lang, isRTL, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);
