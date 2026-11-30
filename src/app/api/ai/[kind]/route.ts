import { NextResponse } from "next/server"; // 서버가 화면 쪽에 응답을 보낼 때 사용하는 도구
import { z } from "zod"; // 요청으로 들어온 값의 자료형과 길이를 검사하는 zod 라이브러리
import { getUserId } from "@/lib/auth";
import { guard, readJson, fail } from "@/lib/api";
import { generateJson } from "@/lib/llm";
import { normalizeCharacterDraft, normalizePlot, normalizeWorld, str } from "@/lib/schemas";

type Ctx = { params: Promise<{ kind: string }> };

// 화면에서 보내는 입력값 검사
const Body = z.object({
  idea: z.string().max(4000).default(""), 
  instruction: z.string().max(2000).optional(),
  genre: z.string().max(20).optional(),
  current: z.unknown().optional(),
  characters: z.array(z.string().max(60)).max(30).optional(),
});

const SYS = {
  character: `당신은 한국어 AI 캐릭터 롤플레이 서비스의 캐릭터 설계 전문가입니다. 사용자의 아이디어로 독창적인 캐릭터 프로필을 만듭니다. 기존 작품의 캐릭터를 복제하지 마세요.
다음 키를 가진 JSON 객체 하나를 출력하세요. 모든 값은 한국어 문자열입니다.
name(이름), tagline(한 줄 소개, 40자 이내), genre(로맨스/판타지/현대물/미스터리/스릴러/학원물/SF/일상/기타 중 하나), greeting(첫 인사말: 대사와 *지문*을 섞어 2~4문장), identity(성별/정체성), age, appearance, personality, speechStyle(구체적인 말투 설명과 대사 예시 포함), background, relationship(사용자와의 관계), worldview, goals, knows(알고 있는 사실), doesNotKnow(모르는 사실), mood(대화 분위기), rules(AI가 연기할 때 지킬 지침)`,
  plot: `당신은 한국어 스토리 채팅의 플롯 작가입니다. 사용자의 아이디어로 AI 캐릭터와 이어 갈 수 있는 플롯을 만듭니다. 기존 작품을 복제하지 마세요.
다음 키를 가진 JSON 객체 하나를 출력하세요.
title(제목), oneLine(이야기 개요 2~3문장), genre, setting(배경과 세계관), tone(분위기와 문체), startSituation(시작 상황), characters(배열: {name, role, desc}), relationships(인물 간 관계), conflict(핵심 갈등), intro(발단), development(전개), crisis(위기), climax(절정), ending(결말 방향), keyEvents(주요 사건 문자열 배열 5~8개, 시간순), rules(이야기의 규칙), firstScene(첫 장면: 사용자가 읽을 3~5문장 묘사), characterRole(캐릭터가 수행해야 할 역할)`,
  world: `당신은 한국어 스토리 세계관 설정집 작가입니다. 사용자의 아이디어로 구조화된 설정집을 만듭니다. 기존 작품을 복제하지 마세요.
다음 키를 가진 JSON 객체 하나를 출력하세요.
name(세계관 이름), description(설명), era(시대적 배경), society(사회 구조), places(배열: {name, desc}), rules(세계의 규칙 문자열 배열), history(배열: {title, desc}), characters(배열: {name, personality, background, relations}), items(배열: {name, desc}), glossary(배열: {term, desc}), mustKeep(반드시 유지해야 하는 설정 문자열 배열), undecided(아직 확정되지 않은 설정 문자열 배열)`,
} as const;

export const POST = (req: Request, { params }: Ctx) =>
  guard(async () => {
    const { kind } = await params;
    await getUserId();
    if (kind !== "character" && kind !== "plot" && kind !== "world") return fail("지원하지 않는 요청입니다.", 404);
    const b = Body.parse(await readJson(req));
    if (!b.idea.trim() && !b.instruction?.trim()) return fail("아이디어나 수정 요청을 입력하세요.");

    let prompt = `아이디어: ${b.idea || "(없음)"}`;
    if (b.genre) prompt += `\n장르: ${b.genre}`;
    if (b.characters?.length) prompt += `\n이야기에 등장시킬 캐릭터: ${b.characters.join(", ")}`;
    if (b.current && b.instruction) {
      prompt = `현재 ${kind === "plot" ? "플롯" : kind === "world" ? "설정집" : "캐릭터"}:\n${JSON.stringify(b.current).slice(0, 12000)}\n\n수정 요청: ${b.instruction}\n요청을 반영하되 나머지 내용은 최대한 유지하고, 전체를 같은 형식의 JSON으로 다시 출력하세요.`;
    } else if (b.current) {
      prompt += `\n\n참고할 기존 내용:\n${JSON.stringify(b.current).slice(0, 8000)}`;
    }

    const raw = await generateJson(SYS[kind], prompt);
    const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    if (kind === "character") return NextResponse.json({ data: normalizeCharacterDraft(raw) });
    if (kind === "plot") return NextResponse.json({ data: normalizePlot(raw), title: str(o.title, 80) });
    return NextResponse.json({ data: normalizeWorld(raw), title: str(o.name, 60) });
  });
