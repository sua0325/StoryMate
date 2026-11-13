import { z } from "zod";
import { GENRES, PROFILE_KEYS } from "./fields";

/* ---------- 안전한 값 정리 (AI 출력/사용자 입력 공통) ---------- */
export const str = (v: unknown, max = 3000): string =>
  typeof v === "string" ? v.trim().slice(0, max) : typeof v === "number" ? String(v) : "";
const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const strList = (v: unknown, max = 50): string[] =>
  Array.isArray(v)
    ? v
        .map((x) => (x && typeof x === "object" ? Object.values(x).join(" ") : str(x, 500)))
        .map((x) => str(x, 500))
        .filter(Boolean)
        .slice(0, max)
    : [];
function objList<K extends string>(v: unknown, keys: readonly K[], max = 50): Record<K, string>[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((x) => x && typeof x === "object")
    .map((x) => Object.fromEntries(keys.map((k) => [k, str((x as Record<string, unknown>)[k], 1500)])) as Record<K, string>)
    .filter((o) => keys.some((k) => o[k]))
    .slice(0, max);
}

/* ---------- 캐릭터 ---------- */
export function normalizeProfile(raw: unknown): Record<string, string> {
  const o = obj(raw);
  return Object.fromEntries(PROFILE_KEYS.map((k) => [k, str(o[k])]));
}

/** AI가 만든 평평한 JSON → 폼 값 */
export function normalizeCharacterDraft(raw: unknown) {
  const o = obj(raw);
  const g = str(o.genre, 20);
  return {
    name: str(o.name, 40),
    tagline: str(o.tagline, 120),
    genre: (GENRES as readonly string[]).includes(g) ? g : "기타",
    greeting: str(o.greeting, 2000),
    profile: normalizeProfile(o),
  };
}

export const CharacterInput = z.object({
  name: z.string().trim().min(1, "캐릭터 이름을 입력하세요.").max(40, "이름은 40자 이내로 입력하세요."),
  tagline: z.string().max(120, "한 줄 소개는 120자 이내로 입력하세요.").default(""),
  genre: z.string().max(20).default("기타"),
  imageUrl: z.string().max(2000).default(""),
  greeting: z.string().trim().min(1, "첫 인사말을 입력하세요.").max(2000, "첫 인사말이 너무 깁니다."),
  isPublic: z.boolean().default(false),
  worldId: z.string().nullable().default(null),
  profile: z.record(z.string(), z.string()).default({}),
});

/* ---------- 설정집 ---------- */
export type WorldData = {
  description: string;
  era: string;
  society: string;
  places: { name: string; desc: string }[];
  rules: string[];
  history: { title: string; desc: string }[];
  characters: { name: string; personality: string; background: string; relations: string }[];
  items: { name: string; desc: string }[];
  glossary: { term: string; desc: string }[];
  mustKeep: string[];
  undecided: string[];
};
export function normalizeWorld(raw: unknown): WorldData {
  const o = obj(raw);
  return {
    description: str(o.description),
    era: str(o.era),
    society: str(o.society),
    places: objList(o.places, ["name", "desc"] as const),
    rules: strList(o.rules),
    history: objList(o.history, ["title", "desc"] as const),
    characters: objList(o.characters, ["name", "personality", "background", "relations"] as const),
    items: objList(o.items, ["name", "desc"] as const),
    glossary: objList(o.glossary, ["term", "desc"] as const),
    mustKeep: strList(o.mustKeep),
    undecided: strList(o.undecided),
  };
}
export const WorldInput = z.object({
  name: z.string().trim().min(1, "세계관 이름을 입력하세요.").max(60),
  data: z.unknown(),
});

/* ---------- 플롯 ---------- */
export type PlotData = {
  oneLine: string;
  genre: string;
  setting: string;
  tone: string;
  startSituation: string;
  characters: { name: string; role: string; desc: string }[];
  relationships: string;
  conflict: string;
  intro: string;
  development: string;
  crisis: string;
  climax: string;
  ending: string;
  keyEvents: string[];
  rules: string;
  firstScene: string;
  characterRole: string;
};
export function normalizePlot(raw: unknown): PlotData {
  const o = obj(raw);
  return {
    oneLine: str(o.oneLine, 600),
    genre: str(o.genre, 20),
    setting: str(o.setting),
    tone: str(o.tone, 500),
    startSituation: str(o.startSituation),
    characters: objList(o.characters, ["name", "role", "desc"] as const, 30),
    relationships: str(o.relationships),
    conflict: str(o.conflict),
    intro: str(o.intro),
    development: str(o.development),
    crisis: str(o.crisis),
    climax: str(o.climax),
    ending: str(o.ending),
    keyEvents: strList(o.keyEvents, 30),
    rules: str(o.rules),
    firstScene: str(o.firstScene),
    characterRole: str(o.characterRole),
  };
}
export const PlotInput = z.object({
  title: z.string().trim().min(1, "플롯 제목을 입력하세요.").max(80),
  kind: z.enum(["storychat", "plot"]).default("storychat"),
  data: z.unknown(),
  links: z
    .array(z.object({ characterId: z.string(), role: z.string().max(300).default("") }))
    .max(30)
    .default([]),
});
