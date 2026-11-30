import type { EventStatus } from "./memoryTypes";

const reportedAction = /(?:^|[^가-힣])(?:읽음|봄|봤음|감|갔음|옴|왔음|있었음|없었음|먹음|받음|줌|삼|구매함|방문함|재방문함|찾아옴|만남|만났음|들름|떠남|도착함|출발함|완료함|확인함|기록함|열림|끝남|발생함)(?=$|[^가-힣])/u;
const pastReportEnding = /[가-힣]+(?:했음|였음|이었음|었음|았음|됐음|되었음)(?=$|[^가-힣])/u;

export function manualEventStatus(text: string, eventDay: number | null, referenceDay: number): EventStatus {
  if (/가정|만약|수도|불확실|미확인|추정|(?:지|하지)\s*않(?:음|았|는다)|(?:지|하지)\s*못(?:함|했)/.test(text)) return "uncertain";
  if (/예정|계획|할 것이다|하기로|약속했|할게|하겠다/.test(text) || (eventDay !== null && eventDay > referenceDay)) {
    return "scheduled";
  }
  return eventDay !== null && (
    /했다|하였다|있었다|발생|갔다|만났다|열렸다|끝났다|기록했다/.test(text) ||
    reportedAction.test(text) || pastReportEnding.test(text)
  ) ? "occurred" : "uncertain";
}

const INTERNAL_DAY = /\bDay[ \t]*([+-]?\d+)\b/gi;
const TIME_EXPRESSION = /\bDay[ \t]*[+-]?\d+\b|(?:(?:\d{1,8}|[일이삼사오육칠팔구십])\s*일|하루|이틀|사흘|나흘|닷새|엿새|이레|여드레|아흐레|열흘)\s*(?:전|후|뒤)(?![가-힣])|내일모레|그저께|어제|오늘|내일|모레|언젠가|시점 미정/gi;
const offsets: Record<string, number> = { 그저께: -2, 어제: -1, 오늘: 0, 내일: 1, 모레: 2, 내일모레: 2 };
const TIME_IN_MEMORY = new RegExp("(?:" + TIME_EXPRESSION.source + ")(?:에는|에도|부터|까지|[에은는이가을를의])?", "gi");
const koreanDays: Record<string, number> = {
  하루: 1, 이틀: 2, 사흘: 3, 나흘: 4, 닷새: 5, 엿새: 6, 이레: 7, 여드레: 8, 아흐레: 9, 열흘: 10,
};

const sinoKoreanDays: Record<string, number> = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9, 십: 10 };

export function elapsedDaysInEvidence(evidence: string) {
  const amounts = [...evidence.matchAll(/(\d{1,5}|[일이삼사오육칠팔구십])\s*일(?=\s*(?:이|가)?\s*(?:지났|지난|지나|흘렀|흘러))|(하루|이틀|사흘|나흘|닷새|엿새|이레|여드레|아흐레|열흘)(?=\s*(?:이|가)?\s*(?:지났|지난|지나|흘렀|흘러))/g)];
  return amounts.length === 1 ? (sinoKoreanDays[amounts[0][1]] ?? koreanDays[amounts[0][2]] ?? Number(amounts[0][1])) : null;
}

export function timeExpressions(text: string) {
  return [...new Set(text.match(TIME_EXPRESSION) ?? [])];
}

export function resolveEventDay(expression: string, day: number | null): number | null {
  const absolute = /^Day[ \t]*([+-]?\d{1,8})$/i.exec(expression);
  if (absolute) return Number(absolute[1]);
  if (day === null) return null;
  if (Object.hasOwn(offsets, expression)) return day + offsets[expression];
  const relative = /^(\d{1,8}|[일이삼사오육칠팔구십]|하루|이틀|사흘|나흘|닷새|엿새|이레|여드레|아흐레|열흘)\s*(?:일\s*)?(전|후|뒤)$/.exec(expression);
  if (!relative) return null;
  return day + (relative[2] === "전" ? -1 : 1) * (koreanDays[relative[1]] ?? sinoKoreanDays[relative[1]] ?? Number(relative[1]));
}

export function stripInternalDays(text: string, replacement = "") {
  return text.replace(INTERNAL_DAY, replacement);
}

export function memoryText(text: string) {
  return text.replace(TIME_IN_MEMORY, "")
    .replace(/\([ \t]*\)/g, "").replace(/[ \t]+/g, " ").trim();
}

export function relativeTime(offset: number) {
  return ({ "-2": "그저께", "-1": "어제", 0: "오늘", 1: "내일", 2: "모레" } as Record<number, string>)[offset]
    ?? `${Math.abs(offset)}일 ${offset < 0 ? "전" : "후"}`;
}

export function createStoryReplyFilter() {
  let pending = "";
  return (chunk: string, flush = false) => {
    pending += chunk;
    // Keep a date token that may span stream chunks.
    const suffix = flush ? "" : pending.match(/\bD(?:a(?:y(?:[ \t]*[+-]?\d*)?)?)?$/i)?.[0] ?? "";
    const ready = pending.slice(0, pending.length - suffix.length);
    pending = suffix;
    return stripInternalDays(ready, "그날");
  };
}
