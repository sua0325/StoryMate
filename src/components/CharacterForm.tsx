"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { GENRES, PROFILE_FIELDS } from "@/lib/fields";
import { Btn, Field, Section, Select, TextArea, TextInput } from "./FormBits";
import { useToast } from "./Toast";

export type CharValues = {
  name: string; tagline: string; genre: string; imageUrl: string; greeting: string;
  isPublic: boolean; worldId: string; profile: Record<string, string>;
};
const EMPTY: CharValues = { name: "", tagline: "", genre: "현대물", imageUrl: "", greeting: "", isPublic: false, worldId: "", profile: {} };

export default function CharacterForm({ id, initial, worlds }: { id?: string; initial?: CharValues; worlds: { id: string; name: string }[] }) {
  const router = useRouter();
  const [v, setV] = useState<CharValues>(initial ?? EMPTY);
  const [idea, setIdea] = useState("");
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const { show, node } = useToast();
  const set = <K extends keyof CharValues>(k: K, val: CharValues[K]) => setV((p) => ({ ...p, [k]: val }));

  async function generate() {
    if (!idea.trim()) return show("캐릭터 아이디어를 입력하세요.", "err");
    setAiBusy(true);
    try {
      const r = await api<{ data: { name: string; tagline: string; genre: string; greeting: string; profile: Record<string, string> } }>("/api/ai/character", "POST", { idea, genre: v.genre });
      setV((p) => ({ ...p, ...r.data }));
      show("AI 초안을 채웠습니다. 내용을 확인하고 수정한 뒤 저장하세요.");
    } catch (e) {
      show((e as Error).message, "err");
    } finally {
      setAiBusy(false);
    }
  }

  async function save() {
    if (!v.name.trim()) return show("캐릭터 이름을 입력하세요.", "err");
    if (!v.greeting.trim()) return show("첫 인사말을 입력하세요.", "err");
    setBusy(true);
    try {
      const body = { ...v, worldId: v.worldId || null };
      const r = id ? await api<{ id: string }>(`/api/characters/${id}`, "PUT", body) : await api<{ id: string }>("/api/characters", "POST", body);
      show("저장했습니다.");
      router.push(`/characters/${r.id}`);
      router.refresh();
    } catch (e) {
      show((e as Error).message, "err");
      setBusy(false);
    }
  }

  async function remove() {
    if (!id || !confirm("이 캐릭터와 관련 대화가 모두 삭제됩니다. 삭제할까요?")) return;
    try {
      await api(`/api/characters/${id}`, "DELETE");
      router.push("/");
      router.refresh();
    } catch (e) {
      show((e as Error).message, "err");
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-xl font-bold">{id ? "캐릭터 수정" : "새 캐릭터 만들기"}</h1>

      <Section title="✨ AI로 초안 만들기" hint="간단한 아이디어만 적으면 프로필 초안을 만들어 줍니다. 직접 작성하려면 아래 항목을 바로 채우세요.">
        <TextArea rows={2} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="예: 비 오는 날마다 나타나는 무뚝뚝한 우산 가게 주인" />
        <Btn onClick={generate} disabled={aiBusy}>{aiBusy ? "AI가 만드는 중…" : "AI로 초안 생성"}</Btn>
      </Section>

      <Section title="기본 정보">
        <Field label="캐릭터 이름 *"><TextInput value={v.name} maxLength={40} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="한 줄 소개"><TextInput value={v.tagline} maxLength={120} onChange={(e) => set("tagline", e.target.value)} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="장르">
            <Select value={v.genre} onChange={(e) => set("genre", e.target.value)}>{GENRES.map((g) => <option key={g}>{g}</option>)}</Select>
          </Field>
          <Field label="연결할 설정집(세계관)">
            <Select value={v.worldId} onChange={(e) => set("worldId", e.target.value)}>
              <option value="">없음</option>
              {worlds.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="프로필 이미지 URL" hint="이미지 주소(https://...)를 붙여 넣으세요. 비워 두면 이름 기반 기본 아바타가 표시됩니다.">
          <TextInput value={v.imageUrl} onChange={(e) => set("imageUrl", e.target.value)} placeholder="https://" />
        </Field>
        <Field label="첫 인사말 *" hint="대화방을 만들 때 캐릭터가 먼저 건네는 말입니다. *별표*로 지문을 감쌀 수 있어요.">
          <TextArea rows={3} value={v.greeting} onChange={(e) => set("greeting", e.target.value)} />
        </Field>
        <label className="flex items-center gap-2 text-sm text-zinc-300">
          <input type="checkbox" checked={v.isPublic} onChange={(e) => set("isPublic", e.target.checked)} /> 다른 사용자에게 공개
        </label>
      </Section>

      <Section title="상세 설정" hint="선택 항목입니다. 적을수록 캐릭터가 더 일관되게 연기합니다.">
        {PROFILE_FIELDS.map((f) => (
          <Field key={f.key} label={f.label}>
            <TextArea rows={f.rows ?? 2} placeholder={f.ph} value={v.profile[f.key] ?? ""} onChange={(e) => set("profile", { ...v.profile, [f.key]: e.target.value })} />
          </Field>
        ))}
      </Section>

      <div className="flex gap-2">
        <Btn onClick={save} disabled={busy} className="flex-1 py-3">{busy ? "저장 중…" : "저장"}</Btn>
        {id && <Btn variant="danger" onClick={remove}>삭제</Btn>}
      </div>
      {node}
    </div>
  );
}
