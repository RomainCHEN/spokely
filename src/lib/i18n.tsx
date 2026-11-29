"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { COPY, type Copy } from "./copy";

export type Lang = "en" | "zh";

interface LanguageContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  toggle: () => void;
  t: Copy;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);
const STORAGE_KEY = "spokely.lang.v1";
const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  const pathname = usePathname();

  useIsomorphicLayoutEffect(() => {
    try {
      const urlLang = new URL(window.location.href).searchParams.get("lang");
      const stored = window.localStorage.getItem(STORAGE_KEY);
      const next = urlLang === "zh" || urlLang === "en" ? urlLang : stored;
      if (next === "zh" || next === "en") {
        setLangState(next);
        if (next === "zh" && urlLang !== "zh") {
          const url = new URL(window.location.href);
          url.searchParams.set("lang", "zh");
          window.history.replaceState(null, "", url);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (lang === "zh" && url.searchParams.get("lang") !== "zh") {
        url.searchParams.set("lang", "zh");
        window.history.replaceState(null, "", url);
      }
    } catch {
      // ignore
    }
  }, [lang, pathname]);

  useEffect(() => {
    const apply = () => {
      document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
      const title =
        lang === "zh"
          ? pathname === "/studio"
            ? "工作台 · Spokely"
            : pathname === "/research"
              ? "研究笔记 · Spokely"
              : pathname === "/privacy"
                ? "隐私 · Spokely"
                : "Spokely — 把稿子读成谱"
          : pathname === "/studio"
            ? "The studio · Spokely"
            : pathname === "/research"
              ? "Research notes · Spokely"
              : pathname === "/privacy"
                ? "Privacy · Spokely"
                : "Spokely — Give your script a score";
      document.title = title;
      const description = document.querySelector('meta[name="description"]');
      if (description) {
        description.setAttribute(
          "content",
          lang === "zh"
            ? "把英文口播稿标成可朗读的韵律谱：意群、重音、弱读、连读和语调，一个字不改。"
            : "Spokely turns any English script into a readable prosody score — thought groups, focus words, weak forms, linking and tone — without changing a single word.",
        );
      }
    };
    apply();
    const timer = window.setTimeout(apply, 80);
    return () => window.clearTimeout(timer);
  }, [lang, pathname]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      const url = new URL(window.location.href);
      if (next === "zh") url.searchParams.set("lang", "zh");
      else url.searchParams.delete("lang");
      window.history.replaceState(null, "", url);
    } catch {
      // ignore
    }
  }, []);

  const toggle = useCallback(() => {
    setLangState((current) => {
      const next = current === "en" ? "zh" : "en";
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
        const url = new URL(window.location.href);
        if (next === "zh") url.searchParams.set("lang", "zh");
        else url.searchParams.delete("lang");
        window.history.replaceState(null, "", url);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const value = useMemo<LanguageContextValue>(
    () => ({ lang, setLang, toggle, t: COPY[lang] }),
    [lang, setLang, toggle],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLang(): LanguageContextValue {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLang must be used inside LanguageProvider");
  }
  return context;
}
