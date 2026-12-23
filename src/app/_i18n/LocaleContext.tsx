"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { LOCALES } from "@/_config/portfolio";
import { STORAGE_KEY, type Locale } from "./ui";

const Ctx = createContext<{ locale: Locale; setLocale: (l: Locale) => void }>({ locale: LOCALES[0], setLocale: () => {} });
export const useLocale = () => useContext(Ctx);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, set] = useState<Locale>(LOCALES[0]);
  useEffect(() => { try { const l = localStorage.getItem(STORAGE_KEY) as Locale; if (LOCALES.includes(l)) set(l); } catch {} }, []); // throws when the visitor blocks site storage
  const setLocale = (l: Locale) => { set(l); try { localStorage.setItem(STORAGE_KEY, l); } catch {} };
  return <Ctx.Provider value={{ locale, setLocale }}>{children}</Ctx.Provider>;
}
