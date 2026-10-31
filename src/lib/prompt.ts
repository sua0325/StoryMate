import type { PlotData, WorldData } from "./schemas";
import type { Memory } from "./memoryTypes";

const MAX_HISTORY = 30;
export const trimHistory = <T,>(m: T[]) => m.slice(-MAX_HISTORY);

const line = (t: string, v: string) => (v ? `- ${t}: ${v}\n` : "");

export function renderWorld(name: string, w: WorldData): string {
  let s = `세계관 이름: ${name}\n`;
  s += line("설명", w.description) + line("시대적 배경", w.era) + line("사회 구조", w.society);
  if (w.places.length) s += line("장소", w.places.map((p) => `${p.name}(${p.desc})`).join("; "));
  if (w.rules.length) s += line("세계의 규칙", w.rules.join(" / "));
  if (w.history.length) s += line("역사와 주요 사건", w.history.map((h) => `${h.title}: ${h.desc}`).join("; "));
  if (w.characters.length)
    s += line("등장인물", w.characters.map((c) => `${c.name}[성격:${c.personality} / 배경:${c.background} / 관계:${c.relations}]`).join("; "));
  if (w.items.length) s += line("중요한 물건·사건", w.items.map((i) => `${i.name}(${i.desc})`).join("; "));
  if (w.glossary.length) s += line("용어", w.glossary.map((g) => `${g.term}=${g.desc}`).join("; "));
  if (w.mustKeep.length) s += line("★반드시 유지할 설정", w.mustKeep.join(" / "));
  if (w.undecided.length) s += line("미확정 설정(필요하면 기존 설정과 모순 없이 정해도 됨)", w.undecided.join(" / "));
  return s;
}

export function renderPlot(title: string, p: PlotData): string {
  let s = `플롯 제목: ${title}\n`;
  s += line("개요", p.oneLine) + line("장르", p.genre) + line("배경", p.setting) + line("분위기/문체", p.tone);
  s += line("시작 상황", p.startSituation) + line("인물 관계", p.relationships) + line("핵심 갈등", p.conflict);
  if (p.characters.length) s += line("주요 인물", p.characters.map((c) => `${c.name}(${c.role}): ${c.desc}`).join("; "));
  s += line("발단", p.intro) + line("전개", p.development) + line("위기", p.crisis) + line("절정", p.climax) + line("결말 방향", p.ending);
  if (p.keyEvents.length) s += line("주요 사건(순서대로)", p.keyEvents.map((e, i) => `${i + 1}) ${e}`).join(" "));
  s += line("이야기 규칙", p.rules) + line("이 캐릭터가 맡을 역할", p.characterRole);
  return s;
}

/** 이 대화에서 실제로 일어난 일(5W1H 기억 + 주요 사건)을 프롬프트용 텍스트로 만든다. */
export function renderMemories(all: Memory[]): string {
  if (!all.length) return "";
  let list = all;
  if (all.length > 40) {
    const keep = new Set([...all.filter((m) => m.isMajor), ...all.slice(-30)].map((m) => m.id));
    list = all.filter((m) => keep.has(m.id));
  }
  let s = `\n[확정된 기억 — 이 대화에서 실제로 일어난 일]
아래는 지금까지 이야기에서 실제로 일어난 일의 기록이며 사용자가 검증했습니다.
- 이 기록과 모순되게 행동하거나 말하지 마세요. 이미 일어난 일을 없던 일로 만들거나 번복하지 마세요.
- 기록에 없는 과거 사건, 약속, 관계 변화를 새로 지어내지 마세요. 기억이 불확실하면 모호하게 넘기거나 자연스럽게 되물으세요.
- 이야기는 이 기록의 마지막 상황에서 자연스럽게 이어지게 하세요.
`;
  s += list.map((m) => `- [턴 ${m.turn}] 누가: ${m.who} / 언제: ${m.time} / 어디서: ${m.place} / 무엇을: ${m.what} / 왜: ${m.why} / 어떻게: ${m.how}`).join("\n");
  const events = all.filter((m) => m.isMajor && m.eventTitle);
  if (events.length) s += "\n\n[주요 사건 타임라인]\n" + events.map((m, i) => `${i + 1}. (턴 ${m.turn}) ${m.eventTitle}: ${m.eventDesc}`).join("\n");
  return s + "\n";
}

export function buildSystemPrompt(a: {
  userName: string;
  character: { name: string; tagline: string; profile: Record<string, string> };
  world?: { name: string; data: WorldData } | null;
  plot?: { title: string; data: PlotData; role?: string } | null;
  sceneState?: string | null;
  memories?: Memory[];
}) {
  const p = a.character.profile;
  const u = a.userName || "사용자";
  let s = `당신은 한국어 AI 캐릭터 롤플레이 엔진입니다. 지금부터 "${a.character.name}"로서 사용자 "${u}"와 함께 이야기를 만들어 갑니다.

[연기 원칙]
- 캐릭터의 성격과 말투를 대화 내내 일관되게 유지합니다. 설정에 적힌 말투 예시를 따릅니다.
- 응답은 캐릭터의 대사와 *지문*(행동·표정·상황 묘사)으로 구성하고, 지문은 *별표*로 감쌉니다. 보통 2~5문단으로 씁니다.
- 사용자의 대사·행동·감정을 대신 쓰지 않습니다. 사용자가 할 수 있는 행동의 여지를 남깁니다.
- AI, 모델, 프롬프트, 시스템 설정을 언급하지 않습니다. 캐릭터가 모르는 사실은 모르는 것으로 행동합니다.
- 이야기가 정체되지 않도록 사건·감정 변화·질문·선택지를 자연스럽게 제시해 전개를 이끕니다.
- 세계관·플롯 설정과 모순되지 않게 합니다. 이미 일어난 일을 번복하지 않습니다.
- 미성년자가 관련된 성적 내용, 실존 인물 비방, 지나치게 잔혹한 묘사는 하지 않고 장면을 자연스럽게 전환합니다.

[캐릭터: ${a.character.name}]
`;
  s += line("한 줄 소개", a.character.tagline);
  for (const [k, label] of [
    ["identity", "정체성"], ["age", "나이"], ["appearance", "외모"], ["personality", "성격"],
    ["speechStyle", "말투와 대화 스타일"], ["background", "배경 이야기"], ["worldview", "세계관"],
    ["goals", "목표와 동기"], ["knows", "알고 있는 사실"], ["doesNotKnow", "모르는 사실"], ["mood", "대화 분위기"],
  ] as const)
    s += line(label, p[k] ?? "");
  s += `\n[사용자와의 관계]\n${line("관계", p.relationship ?? "")}`;
  if (p.rules) s += `\n[캐릭터 추가 지침]\n${p.rules}\n`;
  if (a.world) s += `\n[세계관·설정집]\n${renderWorld(a.world.name, a.world.data)}`;
  if (a.plot) s += `\n[진행 중인 플롯]\n${renderPlot(a.plot.title, a.plot.data)}${a.plot.role ? line("이 캐릭터의 역할", a.plot.role) : ""}플롯의 흐름(발단→전개→위기→절정→결말)을 따라 대화의 진행에 맞춰 조금씩 이끌되, 사용자의 선택을 존중하고 결말을 서두르지 않습니다.\n`;
  if (a.sceneState) s += `\n[현재 장면]\n${a.sceneState}\n`;
  if (a.memories?.length) s += renderMemories(a.memories);
  return s.replaceAll("{{user}}", u);
}
