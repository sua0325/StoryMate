"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import "./appearance.css";

const themes = { purple: "스토리 퍼플", blue: "메신저 블루", yellow: "톡 옐로" } as const;
type Theme = keyof typeof themes;
type Mode = "light" | "dark";
const key = "sm_appearance_v1";
const defaults = () => "dark/purple";
let volatileSelection: string | null = null;

function snapshot() {
  try { return volatileSelection ?? localStorage.getItem(key) ?? defaults(); }
  catch { return volatileSelection ?? defaults(); }
}

function subscribe(update: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) {
      volatileSelection = null;
      update();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(key, update);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(key, update);
  };
}

function useAppearance(): { mode: Mode; theme: Theme } {
  const saved = useSyncExternalStore(subscribe, snapshot, defaults);
  const [mode, theme, ...extra] = saved.split("/");
  if ((mode === "light" || mode === "dark") && theme && Object.hasOwn(themes, theme) && !extra.length) {
    return { mode, theme: theme as Theme };
  }
  return { mode: "dark", theme: "purple" };
}

function save(mode: Mode, theme: Theme) {
  const selection = mode + "/" + theme;
  try { localStorage.setItem(key, selection); volatileSelection = null; }
  catch { volatileSelection = selection; }
  window.dispatchEvent(new Event(key));
}

export function AppearanceScope({ children, className = "" }: { children: ReactNode; className?: string }) {
  const { mode, theme } = useAppearance();
  return <div data-sm-mode={mode} data-chat-theme={theme} className={`sm-appearance ${className}`}>{children}</div>;
}

export function AppearanceOptions() {
  const { mode, theme } = useAppearance();
  return (
    <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
      <h2 className="font-semibold">화면 및 테마</h2>
      <fieldset className="mt-4">
        <legend className="mb-2 text-sm font-medium">화면 모드</legend>
        <div className="mode-switch">
          {(["light", "dark"] as const).map((value) => (
            <label key={value}>
              <input className="sr-only" type="radio" name="screen-mode" checked={mode === value} onChange={() => save(value, theme)} />
              <span>{value === "light" ? "라이트" : "다크"}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="theme-picker mt-4 min-w-0 border-t border-zinc-800 pt-3">
        <legend className="float-left mb-2 w-full text-sm font-medium">채팅 테마</legend>
        <div className="theme-cards clear-both">
          {(Object.keys(themes) as Theme[]).map((value) => (
            <label key={value}>
              <input className="sr-only" type="radio" name="chat-theme" checked={theme === value} onChange={() => save(mode, value)} />
              <span className="theme-card">
                <span aria-hidden="true" data-chat-theme={value} className="theme-preview">
                  <span data-bubble-tail="" className="bubble-other">내일도 여기서 만날까?</span>
                  <span data-bubble-tail="" className="bubble-own">응, 세 시에!</span>
                </span>
                <span className="theme-name">{themes[value]}<span aria-hidden="true" className="theme-check">✓</span></span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </section>
  );
}
