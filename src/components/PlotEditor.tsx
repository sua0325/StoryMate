"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api } from "@/lib/client";
import { GENRES } from "@/lib/fields";
import type { PlotData } from "@/lib/schemas";
import { Btn, Field, ObjectList, Section, Select, StringList, TextArea, TextInput } from "./FormBits";
import { useToast } from "./Toast";

type Kind = "storychat" | "plot";
type StrKey = "oneLine" | "genre" | "setting" | "tone" | "startSituation" | "relationships" | "conflict" | "intro" | "development" | "crisis" | "climax" | "ending" | "rules" | "firstScene" | "characterRole";
type Link = { characterId: string; role: string };
const EDIT_STEPS = ["기본 정보", "등장인물", "갈등·전개", "규칙·장면"];

export default function PlotEditor({ id, initial, characters }: {
  id?: string;
  initial: { title: string; kind: Kind; data: PlotData; links: Link[] };
  characters: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState(initial.title);
  const [kind, setKind] = useState<Kind>(initial.kind);
  const [d, setD] = useState<PlotData>(initial.data);
  const [links, setLinks] = useState<Link[]>(initial.links);
  const [idea, setIdea] = useState("");
  const [instruction, setInstruction] = useState("");
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [startChar, setStartChar] = useState("");
  const [step, setStep] = useState(0);
  const dragStartX = useRef<number | null>(null);
  const { show, node } = useToast();

  const setS = (k: StrKey, val: string) => setD((p) => ({ ...p, [k]: val }));
  const T = (k: StrKey, label: string, rows = 3, ph?: string) => (
    <Field label={label}><TextArea rows={rows} placeholder={ph} value={d[k]} onChange={(e) => setS(k, e.target.value)} /></Field>
  );
  const hasContent = Boolean(d.oneLine || d.conflict || d.keyEvents.length || d.intro);
  const nameOf = (cid: string) => characters.find((c) => c.id === cid)?.name ?? "";

  async function ai(revise: boolean) {
    if (revise ? !instruction.trim() : !idea.trim()) return show(revise ? "수정 요청을 입력하세요." : "이야기 아이디어를 입력하세요.", "err");
    setAiBusy(true);
    try {
      const r = await api<{ data: PlotData; title: string }>("/api/ai/plot", "POST", {
        idea, genre: d.genre || undefined, characters: links.map((l) => nameOf(l.characterId)).filter(Boolean),
        ...(revise ? { current: { title, ...d }, instruction } : {}),
      });
      setD(r.data);
      if (r.title && (revise || !title.trim())) setTitle(r.title);
      if (revise) setInstruction("");
      show("AI 결과를 반영했습니다. 확인하고 수정한 뒤 저장하세요. (저장 전에는 확정되지 않습니다)");
    } catch (e) {
      show((e as Error).message, "err");
    } finally {
      setAiBusy(false);
    }
  }

  async function save() {
    if (!title.trim()) return show("플롯 제목을 입력하세요.", "err");
    setBusy(true);
    try {
      const body = { title, kind, data: d, links };
      const r = id ? await api<{ id: string }>(`/api/plots/${id}`, "PUT", body) : await api<{ id: string }>("/api/plots", "POST", body);
      show("플롯을 저장했습니다.");
      if (id) router.refresh();
      else router.replace(`/plots/${r.id}`);
      setBusy(false);
    } catch (e) {
      show((e as Error).message, "err");
      setBusy(false);
    }
  }

  async function remove() {
    if (!id || !confirm("이 플롯을 삭제할까요? 이 플롯을 쓰던 대화는 유지되고 연결만 해제됩니다.")) return;
    try {
      await api(`/api/plots/${id}`, "DELETE");
      router.push("/plots");
      router.refresh();
    } catch (e) {
      show((e as Error).message, "err");
    }
  }

  async function startChat() {
    const cid = startChar || links[0]?.characterId || characters[0]?.id;
    if (!cid) return show("대화할 캐릭터를 먼저 만들어 주세요.", "err");
    try {
      const r = await api<{ id: string }>("/api/conversations", "POST", { characterId: cid, plotId: id });
      router.push(`/chat/${r.id}`);
    } catch (e) {
      show((e as Error).message, "err");
    }
  }

  const toggle = (cid: string) => setLinks((p) => (p.some((l) => l.characterId === cid) ? p.filter((l) => l.characterId !== cid) : [...p, { characterId: cid, role: "" }]));
  const linkedIds = links.map((l) => l.characterId);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold">{id ? "플롯 편집" : kind === "storychat" ? "AI와 플롯 만들기" : "플롯 직접 만들기"}</h1>
        <Select value={kind} onChange={(e) => setKind(e.target.value as Kind)} style={{ width: "auto" }}>
          <option value="storychat">AI와 플롯 만들기</option>
          <option value="plot">플롯 직접 만들기</option>
        </Select>
      </div>

      {kind === "storychat" && (
        id ? (
          <div className="space-y-2">
            <TextInput value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder="AI에게 수정 요청: 예) 결말을 비극으로, 갈등을 더 강하게" />
            <Btn variant="ghost" onClick={() => ai(true)} disabled={aiBusy}>{aiBusy ? "AI가 수정하는 중…" : "AI에게 수정 요청"}</Btn>
          </div>
        ) : (
          <Section title="✨ AI와 플롯 만들기" hint="아이디어를 입력하면 개요, 인물, 갈등, 주요 사건, 시작 장면을 제안합니다. 결과는 아래에서 수정하고 저장해야 확정됩니다.">
            <TextArea rows={3} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="예: 폐교된 학교에서 매일 밤 울리는 종소리의 비밀을 쫓는 이야기" />
            <div className="flex flex-wrap gap-2">
              <Select value={d.genre} onChange={(e) => setS("genre", e.target.value)} style={{ width: "auto" }}>
                <option value="">장르 선택</option>
                {GENRES.map((g) => <option key={g}>{g}</option>)}
              </Select>
              <Btn onClick={() => ai(false)} disabled={aiBusy}>{aiBusy ? "AI가 만드는 중…" : "AI로 플롯 생성"}</Btn>
            </div>
            {hasContent && (
              <div className="space-y-2 border-t border-zinc-800 pt-3">
                <TextInput value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder="AI에게 수정 요청: 예) 결말을 비극으로, 갈등을 더 강하게" />
                <Btn variant="ghost" onClick={() => ai(true)} disabled={aiBusy}>AI에게 수정 요청</Btn>
              </div>
            )}
          </Section>
        )
      )}

      <nav aria-label="플롯 작성 단계" className="rounded-2xl border border-zinc-800 bg-zinc-900/50 px-3 py-4 sm:px-5">
        <ol className="flex items-center justify-center gap-2">
          {EDIT_STEPS.map((label, index) => (
            <li key={label}>
              <button type="button" onClick={() => setStep(index)} aria-label={`${index + 1}단계: ${label}`} aria-current={step === index ? "step" : undefined}
                className={`h-2.5 rounded-full transition-all ${step === index ? "w-5 bg-white" : "w-2.5 bg-zinc-600 hover:bg-zinc-400"}`} />
            </li>
          ))}
        </ol>
      </nav>

      <div
        className="touch-pan-y cursor-grab active:cursor-grabbing"
        onPointerDown={(event) => {
          const target = event.target;
          if (target instanceof HTMLElement && target.closest("input, textarea, select, button, a, [contenteditable='true']")) return;
          if (event.pointerType === "mouse" && event.button !== 0) return;
          dragStartX.current = event.clientX;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerUp={(event) => {
          if (dragStartX.current === null) return;
          const delta = event.clientX - dragStartX.current;
          dragStartX.current = null;
          if (Math.abs(delta) > 60) setStep((current) => Math.max(0, Math.min(EDIT_STEPS.length - 1, current + (delta < 0 ? 1 : -1))));
        }}
        onPointerCancel={() => { dragStartX.current = null; }}
      >
        {step === 0 && (
          <Section title="기본 정보">
            <Field label="제목 *"><TextInput value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} /></Field>
            {T("oneLine", kind === "storychat" ? "이야기 개요" : "한 줄 소개", 2)}
            <Field label="장르">
              <Select value={d.genre} onChange={(e) => setS("genre", e.target.value)}>
                <option value="">선택 안 함</option>
                {GENRES.map((g) => <option key={g}>{g}</option>)}
              </Select>
            </Field>
            {T("setting", "배경 / 세계관", 3)}
            {kind === "storychat" && <>{T("tone", "분위기와 문체", 2)}{T("startSituation", "시작 상황", 3)}</>}
          </Section>
        )}

        {step === 1 && (
          <Section title="등장인물과 관계">
            <ObjectList label="주요 등장인물" items={d.characters} fields={[{ key: "name", label: "이름" }, { key: "role", label: "역할" }, { key: "desc", label: "설명", rows: 2 }]}
              onChange={(v) => setD((p) => ({ ...p, characters: v as PlotData["characters"] }))} />
            {T("relationships", "인물 간 관계", 3)}
            <div className="space-y-2">
              <div className="text-sm font-medium text-zinc-300">이 플롯에 연결할 캐릭터 (대화 시작 때 사용)</div>
              {characters.length === 0 && <p className="text-xs text-zinc-500">아직 캐릭터가 없습니다. 먼저 캐릭터를 만들어 주세요.</p>}
              {characters.map((c) => {
                const l = links.find((x) => x.characterId === c.id);
                return (
                  <div key={c.id} className="flex items-center gap-2">
                    <label className="flex w-36 shrink-0 items-center gap-2 text-sm"><input type="checkbox" checked={linkedIds.includes(c.id)} onChange={() => toggle(c.id)} /> <span className="truncate">{c.name}</span></label>
                    {l && <TextInput placeholder="이 캐릭터가 맡을 역할" value={l.role} onChange={(e) => setLinks((p) => p.map((x) => (x.characterId === c.id ? { ...x, role: e.target.value } : x)))} />}
                  </div>
                );
              })}
            </div>
          </Section>
        )}

        {step === 2 && (
          <Section title="갈등과 전개">
            {T("conflict", "핵심 갈등", 3)}
            {kind === "plot" && <>{T("intro", "발단")}{T("development", "전개")}{T("crisis", "위기")}{T("climax", "절정")}{T("ending", "결말 방향")}</>}
            <StringList label="주요 사건 (시간순)" items={d.keyEvents} onChange={(v) => setD((p) => ({ ...p, keyEvents: v }))} placeholder="사건 한 줄" />
            {kind === "storychat" && T("ending", "결말 방향 (선택)", 2)}
          </Section>
        )}

        {step === 3 && (
          <Section title="규칙과 첫 장면">
            {T("rules", "이야기의 규칙", 3, "예: 마법은 낮에는 쓸 수 없다")}
            {T("firstScene", "첫 번째 장면", 4, "대화방이 열릴 때 가장 먼저 보이는 장면 묘사")}
            {kind === "plot" && T("characterRole", "캐릭터가 수행해야 할 역할", 3)}
          </Section>
        )}
      </div>

      <div className="flex justify-end gap-2">
        <Btn onClick={save} disabled={busy} className="px-3 py-1.5">{busy ? "저장 중…" : "플롯 저장"}</Btn>
        {id && <Btn variant="danger" onClick={remove}>삭제</Btn>}
      </div>

      {id ? (
        <Section title="💬 이 플롯으로 대화 시작" hint="저장된 플롯이 대화 컨텍스트에 반영됩니다.">
          <Select value={startChar} onChange={(e) => setStartChar(e.target.value)}>
            <option value="">{links.length ? "연결된 첫 캐릭터" : "캐릭터 선택"}</option>
            {(links.length ? characters.filter((c) => linkedIds.includes(c.id)) : characters).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <div className="flex justify-end">
            <Btn onClick={startChat} className="px-3 py-1.5">대화 시작</Btn>
          </div>
        </Section>
      ) : <p className="text-center text-xs text-zinc-500">플롯을 저장하면 이 플롯으로 바로 대화를 시작할 수 있습니다.</p>}
      {node}
    </div>
  );
}
