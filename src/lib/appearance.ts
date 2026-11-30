export const appearanceKey = "sm_appearance_v1";
export const themes = { burgundy: "스토리 버건디", blue: "메신저 블루", yellow: "톡 옐로" } as const;
export type Theme = keyof typeof themes;
export type Mode = "light" | "dark";
export const defaultAppearance = "dark/burgundy";

export function parseAppearance(saved: string): { mode: Mode; theme: Theme } {
  const [savedMode, savedTheme, ...extra] = saved.split("/");
  const mode = savedMode === "light" ? "light" : "dark";
  const theme = !extra.length && (savedTheme === "blue" || savedTheme === "yellow") ? savedTheme : "burgundy";
  return { mode, theme };
}

export function applyAppearance(saved: string) {
  const { mode, theme } = parseAppearance(saved);
  document.documentElement.dataset.smMode = mode;
  document.documentElement.dataset.smChatTheme = theme;
}

// Emit the same parser used after hydration so first paint respects the saved selection.
export const appearanceBootstrap = `(() => {
  const parse = (${parseAppearance.toString()});
  let saved = ${JSON.stringify(defaultAppearance)};
  try { saved = localStorage.getItem(${JSON.stringify(appearanceKey)}) ?? saved; } catch {}
  const { mode, theme } = parse(saved);
  document.documentElement.dataset.smMode = mode;
  document.documentElement.dataset.smChatTheme = theme;
})();`;
