import React, { createContext, useCallback, useContext, useState } from 'react';

const Ctx = createContext({ lang: 'ar', t: (ar) => ar, setLang: () => {}, dir: 'rtl' });

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(() => localStorage.getItem('masar.lang') || 'ar');
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.lang = lang;
  document.documentElement.dir = dir;
  const setLang = useCallback((l) => {
    setLangState(l);
    localStorage.setItem('masar.lang', l);
  }, []);
  const t = useCallback((ar, en) => (lang === 'ar' ? ar : en), [lang]);
  return <Ctx.Provider value={{ lang, t, setLang, dir }}>{children}</Ctx.Provider>;
}

export const useLang = () => useContext(Ctx);

export function money(v, lang) {
  const n = Number(v || 0);
  const s = n.toLocaleString('en-US', { maximumFractionDigits: 2 });
  const isolated = '\u200e' + s + '\u200e';
  return lang === 'ar' ? isolated + ' ج.م' : 'EGP ' + s;
}
export function num(v) {
  return Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
}
export function shortDay(d) {
  if (!d) return '';
  const parts = String(d).slice(0, 10).split('-');
  return parts[2] + '/' + parts[1];
}
export function timeOf(ts) {
  if (!ts) return '';
  return String(ts).slice(11, 16);
}
export function dayOf(ts) {
  if (!ts) return '';
  return String(ts).slice(0, 10);
}
