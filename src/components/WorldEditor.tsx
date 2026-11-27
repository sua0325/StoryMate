"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import type { WorldData } from "@/lib/schemas";
import { Btn, Field, ObjectList, Section, StringList, TextArea, TextInput } from "./FormBits";
import { useToast } from "./Toast";

export default function WorldEditor({ id, initial }: { id?: string; initial: { name: string; data: WorldData } }) {
  const router = useRouter();
  const [name, setName] = useState(initial.name);
  const [d, setD] = useState<WorldData>(initial.data);
  const [idea, setIdea] = useState("");
  const [instruction, setInstruction] = useState("");
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const { show, node } = useToast();

  const hasContent = Boolean(d.description || d.places.length || d.rules.length);
  const list = <K extends keyof WorldData>(k: K) => (v: unknown) => setD((p) => ({ ...p, [k]: v as WorldData[K] }));

  async function ai(revise: boolean) {
    if (revise ? !instruction.trim() : !idea.trim()) return show(revise ? "수정 요청을 입력하세요." : "세계관 아이디어를 입력하세요.", "err");
    setAiBusy(true);
    try {
      const r = await api<{ data: WorldData; title: string }>("/api/ai/world", "POST", {
        idea, ...(revise ? { current: { name, ...d }, instruction } : {}),
      });
      setD(r.data);
      if (r.title && (revise || !name.trim())) setName(r.title);
      if (revise) setInstruction("");
      show("AI 초안을 반영했습니다. 확인하고 수정한 뒤 저장하세요.");
    } catch (e) {
      show((e as Error).message, "err");
    } finally {
      setAiBusy(false);
    }
  }

  async function save() {
    if (!name.trim()) return show("세계관 이름을 입력하세요.", "err");
    setBusy(true);
    try {
      const body = { name, data: d };
      const r = id ? await api<{ id: string }>(`/api/worlds/${id}`, "PUT", body) : await api<{ id: string }>("/api/worlds", "POST", body);
      show("설정집을 저장했습니다.");
      if (id) router.refresh();
      else router.replace(`/worlds/${r.id}`);
      setBusy(false);
    } catch (e) {
      show((e as Error).message, "err");
      setBusy(false);
    }
  }

  async function remove() {
    if (!id || !confirm("이 설정집을 삭제할까요? 연결된 캐릭터와 대화는 유지되고 연결만 해제됩니다.")) return;
    try {
      await api(`/api/worlds/${id}`, "DELETE");
      router.push("/worlds");
      router.refresh();
    } catch (e) {
      show((e as Error).message, "err");
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-xl font-bold">{id ? "설정집 편집" : "새 설정집 만들기"}</h1>

      <Section title="✨ AI로 설정집 초안 만들기" hint="세계관 아이디어를 적으면 항목별 초안을 만들어 줍니다. 저장 전에 자유롭게 고칠 수 있습니다.">
        <TextArea rows={3} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="예: 바다가 말라 버린 뒤 사막 위를 떠다니는 배에서 사는 사람들" />
        <Btn onClick={() => ai(false)} disabled={aiBusy}>{aiBusy ? "AI가 만드는 중…" : "AI로 초안 생성"}</Btn>
        {hasContent && (
          <div className="space-y-2 border-t border-zinc-700 pt-3">
            <TextInput value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder="AI에게 수정 요청: 예) 마법 체계를 더 자세히" />
            <Btn variant="ghost" onClick={() => ai(true)} disabled={aiBusy}>AI에게 수정 요청</Btn>
          </div>
        )}
      </Section>

      <Section title="세계관 개요">
        <Field label="세계관 이름 *"><TextInput value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="설명"><TextArea rows={3} value={d.description} onChange={(e) => setD((p) => ({ ...p, description: e.target.value }))} /></Field>
        <Field label="시대적 배경"><TextArea rows={2} value={d.era} onChange={(e) => setD((p) => ({ ...p, era: e.target.value }))} /></Field>
        <Field label="사회 구조"><TextArea rows={3} value={d.society} onChange={(e) => setD((p) => ({ ...p, society: e.target.value }))} /></Field>
      </Section>

      <Section title="장소 · 규칙 · 역사">
        <ObjectList label="장소 및 지역" items={d.places} fields={[{ key: "name", label: "이름" }, { key: "desc", label: "설명", rows: 2 }]} onChange={list("places")} />
        <StringList label="세계관의 규칙" items={d.rules} onChange={list("rules")} placeholder="규칙 한 줄" />
        <ObjectList label="역사 및 주요 사건" items={d.history} fields={[{ key: "title", label: "사건" }, { key: "desc", label: "설명", rows: 2 }]} onChange={list("history")} />
      </Section>

      <Section title="등장인물">
        <ObjectList label="등장인물 목록" items={d.characters}
          fields={[{ key: "name", label: "이름" }, { key: "personality", label: "성격", rows: 2 }, { key: "background", label: "배경", rows: 2 }, { key: "relations", label: "인물 간 관계", rows: 2 }]}
          onChange={list("characters")} />
      </Section>

      <Section title="물건 · 용어">
        <ObjectList label="중요한 물건이나 사건" items={d.items} fields={[{ key: "name", label: "이름" }, { key: "desc", label: "설명", rows: 2 }]} onChange={list("items")} />
        <ObjectList label="용어 사전" items={d.glossary} fields={[{ key: "term", label: "용어" }, { key: "desc", label: "뜻", rows: 2 }]} onChange={list("glossary")} />
      </Section>

      <Section title="설정 확정 관리" hint="'반드시 유지'는 대화에서 어기지 않도록 강하게 반영됩니다.">
        <StringList label="반드시 유지해야 하는 설정" items={d.mustKeep} onChange={list("mustKeep")} />
        <StringList label="아직 확정되지 않은 설정" items={d.undecided} onChange={list("undecided")} />
      </Section>

      <div className="flex gap-2">
        <Btn onClick={save} disabled={busy} className="flex-1 py-3">{busy ? "저장 중…" : "설정집 저장"}</Btn>
        {id && <Btn variant="danger" onClick={remove}>삭제</Btn>}
      </div>
      <p className="text-center text-xs text-zinc-500">저장한 설정집은 캐릭터 설정 화면이나 대화방에서 연결하면 대화에 반영됩니다.</p>
      {node}
    </div>
  );
}
