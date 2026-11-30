"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { api } from "@/lib/client";
import { GENRES, PROFILE_FIELDS, type FieldDef } from "@/lib/fields";
import Avatar from "./Avatar";
import { Btn, Field, Select, TextArea, TextInput } from "./FormBits";
import { useToast } from "./Toast";

export type CharValues = {
  name: string; tagline: string; genre: string; imageUrl: string; greeting: string;
  isPublic: boolean; worldId: string; profile: Record<string, string>;
};
const EMPTY: CharValues = { name: "", tagline: "", genre: "현대물", imageUrl: "", greeting: "", isPublic: false, worldId: "", profile: {} };

const profileKeys = ["identity", "age", "appearance"];
const conversationKeys = ["personality", "speechStyle", "relationship", "mood"];
const profileFields = PROFILE_FIELDS.filter((field) => profileKeys.includes(field.key));
const conversationFields = PROFILE_FIELDS.filter((field) => conversationKeys.includes(field.key));
const detailFields = PROFILE_FIELDS.filter((field) => !profileKeys.includes(field.key) && !conversationKeys.includes(field.key));

function FormSection({ title, defaultOpen, showChevron, children }: { title: string; defaultOpen?: boolean; showChevron?: boolean; children: ReactNode }) {
  return (
    <details open={defaultOpen} className="group/section rounded-2xl border border-zinc-700 bg-zinc-900/50">
      <summary className={`cursor-pointer rounded-2xl px-4 py-3 font-semibold text-zinc-100${showChevron ? " flex list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden" : ""}`}>
        {title}
        {showChevron && <span aria-hidden="true" className="mr-1 size-2 shrink-0 -rotate-45 border-r border-b group-open/section:rotate-45" />}
      </summary>
      <div className="space-y-4 px-4 pb-4">{children}</div>
    </details>
  );
}

function ImageLink({ name, value, onChange }: { name: string; value: string; onChange: (url: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [failedUrl, setFailedUrl] = useState("");
  const url = value.trim();
  const failed = !!url && failedUrl === url;
  const previewUrl = failed ? "" : url;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4">
        <div className="space-y-2 text-xs text-zinc-400">
          {editing && <p>목록용</p>}
          <div className="flex h-24 w-[90px] items-center justify-center overflow-hidden rounded-xl border border-zinc-700 bg-zinc-900">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={previewUrl} src={previewUrl} alt="목록용 프로필 이미지 미리보기" onError={() => setFailedUrl(previewUrl)} className="h-full w-full object-cover" />
            ) : <Avatar name={name} size={48} />}
          </div>
        </div>
        {editing ? (
          <div className="space-y-2 self-start text-xs text-zinc-400">
            <p>채팅용</p>
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={previewUrl} src={previewUrl} alt="채팅용 프로필 이미지 미리보기" onError={() => setFailedUrl(previewUrl)} className="size-10 rounded-full object-cover" />
            ) : <Avatar name={name} size={40} />}
          </div>
        ) : (
          <Btn variant="ghost" onClick={() => setEditing(true)}>{url ? "이미지 링크 변경" : "이미지 링크 추가"}</Btn>
        )}
      </div>
      {editing && (
        <div>
          <Field label="프로필 이미지 URL" hint="주소를 비우면 기본 아바타가 표시됩니다.">
            <TextInput autoFocus inputMode="url" maxLength={2000} value={value} placeholder="https://" aria-invalid={failed}
              aria-describedby={failed ? "character-image-error" : undefined}
              onChange={(e) => {
                if (e.target.value.trim() !== url) setFailedUrl("");
                onChange(e.target.value);
              }} />
          </Field>
          {failed && <p id="character-image-error" role="status" className="mt-1 text-sm text-red-400">이미지를 불러오지 못했어요. 이미지 주소를 확인해 주세요.</p>}
        </div>
      )}
    </div>
  );
}

export default function CharacterForm({ id, initial, worlds }: { id?: string; initial?: CharValues; worlds: { id: string; name: string }[] }) {
  const router = useRouter();
  const [v, setV] = useState<CharValues>(initial ?? EMPTY);
  const [idea, setIdea] = useState("");
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [requiredError, setRequiredError] = useState<"name" | "greeting" | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const { show, node } = useToast();
  const set = <K extends keyof CharValues>(k: K, val: CharValues[K]) => setV((p) => ({ ...p, [k]: val }));

  async function generate() {
    if (!idea.trim()) return show("캐릭터 아이디어를 입력하세요.", "err");
    setAiBusy(true);
    try {
      const r = await api<{ data: { name: string; tagline: string; genre: string; greeting: string; profile: Record<string, string> } }>("/api/ai/character", "POST", { idea, genre: v.genre });
      setV((p) => ({ ...p, ...r.data }));
      setRequiredError(null);
      show("AI 초안을 채웠습니다. 내용을 확인하고 수정한 뒤 저장하세요.");
    } catch (e) {
      show((e as Error).message, "err");
    } finally {
      setAiBusy(false);
    }
  }

  async function save() {
    if (busy || aiBusy) return;
    const missing = !v.name.trim() ? "name" : !v.greeting.trim() ? "greeting" : null;
    setRequiredError(missing);
    if (missing) {
      const input = formRef.current?.elements.namedItem(missing);
      if (input instanceof HTMLElement) {
        const section = input.closest("details");
        if (section) section.open = true;
        input.focus();
      }
      return;
    }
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

  function renderProfileField(field: FieldDef) {
    return (
      <Field key={field.key} label={field.label}>
        <TextArea rows={field.rows ?? 2} placeholder={field.ph} value={v.profile[field.key] ?? ""}
          onChange={(e) => set("profile", { ...v.profile, [field.key]: e.target.value })} />
      </Field>
    );
  }

  return (
    <form ref={formRef} noValidate onSubmit={(e) => { e.preventDefault(); void save(); }} className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-xl font-bold">{id ? "캐릭터 수정" : "새 캐릭터 만들기"}</h1>

      {id && initial && (
        <div className="flex items-center gap-4 rounded-2xl border border-zinc-700 bg-zinc-900/50 p-4">
          <Avatar name={initial.name} imageUrl={initial.imageUrl} size={72} />
          <div className="min-w-0">
            <p className="wrap-anywhere text-lg font-semibold">{initial.name}</p>
            <p className="whitespace-pre-wrap wrap-anywhere text-sm text-brand-accent">{initial.tagline}</p>
          </div>
        </div>
      )}

      <FormSection title={id ? "AI로 초안 만들기 ✨" : "✨ AI로 초안 만들기"} defaultOpen={!id} showChevron>
        <Field label="캐릭터 아이디어" hint={id ? "생성한 초안이 이름, 소개, 장르, 첫 인사말과 서술 항목을 채웁니다." : "간단한 아이디어를 적으면 프로필과 첫 인사말을 채워 줍니다."}>
          <TextArea rows={2} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="예: 비 오는 날마다 나타나는 무뚝뚝한 우산 가게 주인" />
        </Field>
        <Btn onClick={generate} disabled={busy || aiBusy}>{aiBusy ? "AI가 만드는 중…" : "AI로 초안 생성"}</Btn>
      </FormSection>

      <FormSection title="프로필" defaultOpen>
        <ImageLink name={v.name} value={v.imageUrl} onChange={(url) => set("imageUrl", url)} />
        <div>
          <Field label="캐릭터 이름 *">
            <TextInput name="name" required value={v.name} maxLength={40} aria-invalid={requiredError === "name"}
              aria-describedby={requiredError === "name" ? "character-name-error" : undefined}
              onChange={(e) => {
                set("name", e.target.value);
                if (requiredError === "name" && e.target.value.trim()) setRequiredError(null);
              }} />
          </Field>
          {requiredError === "name" && <p id="character-name-error" role="alert" className="mt-1 text-sm text-red-400">캐릭터 이름을 입력하세요.</p>}
        </div>
        <Field label="한 줄 소개"><TextArea rows={2} value={v.tagline} maxLength={120} onChange={(e) => set("tagline", e.target.value)} /></Field>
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
        {profileFields.map(renderProfileField)}
        <label className="flex items-center gap-2 text-sm text-zinc-300">
          <input type="checkbox" checked={v.isPublic} onChange={(e) => set("isPublic", e.target.checked)} /> 다른 사용자에게 공개
        </label>
      </FormSection>

      <FormSection title="성격과 대화" defaultOpen>
        {conversationFields.slice(0, 2).map(renderProfileField)}
        <div>
          <Field label="첫 인사말 *" hint="대화방을 만들 때 캐릭터가 먼저 건네는 말입니다. *별표*로 지문을 감쌀 수 있어요.">
            <TextArea name="greeting" required rows={4} value={v.greeting} aria-invalid={requiredError === "greeting"}
              aria-describedby={requiredError === "greeting" ? "character-greeting-error" : undefined}
              onChange={(e) => {
                set("greeting", e.target.value);
                if (requiredError === "greeting" && e.target.value.trim()) setRequiredError(null);
              }} />
          </Field>
          {requiredError === "greeting" && <p id="character-greeting-error" role="alert" className="mt-1 text-sm text-red-400">첫 인사말을 입력하세요.</p>}
        </div>
        {conversationFields.slice(2).map(renderProfileField)}
      </FormSection>

      <FormSection title="상세 설정">
        {detailFields.map(renderProfileField)}
      </FormSection>

      <div className="sticky bottom-0 z-10 flex gap-2 border-t border-zinc-700 bg-zinc-950/95 py-3">
        <Btn type="submit" disabled={busy || aiBusy} className="flex-1 py-3">{busy ? "저장 중…" : id ? "변경사항 저장" : "캐릭터 생성"}</Btn>
        {id && <Btn variant="danger" disabled={busy || aiBusy} onClick={remove}>삭제</Btn>}
      </div>
      {node}
    </form>
  );
}
