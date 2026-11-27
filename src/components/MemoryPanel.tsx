"use client";
import { useId, useState } from "react";
import { api } from "@/lib/client";
import { MEM_FIELDS, type Memory } from "@/lib/memoryTypes";
import { Btn, inputCls } from "./FormBits";

type Draft = Omit<Memory, "id" | "turn">;
const PAGE_SIZE = 4;
const blank = (major = false): Draft => ({ who: "", time: "", place: "", what: "", why: "", how: "", isMajor: major, eventTitle: "", eventDesc: "" });
const toDraft = (m: Memory): Draft => ({ who: m.who, time: m.time, place: m.place, what: m.what, why: m.why, how: m.how, isMajor: m.isMajor, eventTitle: m.eventTitle, eventDesc: m.eventDesc });

function memoryTitle(memory: Memory) {
  const candidates = [memory.eventTitle, memory.eventDesc, memory.what, ...MEM_FIELDS.map(([key]) => memory[key])];
  return candidates.find((value) => value.trim())?.trim() ?? "기억";
}

function Form({ initial, busy, onSave, onCancel }: { initial: Draft; busy: boolean; onSave: (d: Draft) => void; onCancel: () => void }) {
  const [v, setV] = useState<Draft>(initial);
  const set = (k: keyof Draft, val: string | boolean) => setV((p) => ({ ...p, [k]: val }));
  return (
    <div className="space-y-2 rounded-xl border border-brand-accent/40 bg-zinc-900 p-3 text-xs">
      {MEM_FIELDS.map(([k, label]) => (
        <label key={k} className="block">
          <span className="text-zinc-400">{label}{k === "what" ? " *" : ""}</span>
          <input className={inputCls + " mt-0.5"} value={v[k]} maxLength={300} onChange={(e) => set(k, e.target.value)} />
        </label>
      ))}
      <label className="flex items-center gap-2 text-zinc-300">
        <input type="checkbox" checked={v.isMajor} onChange={(e) => set("isMajor", e.target.checked)} /> 주요 사건 (타임라인에 표시)
      </label>
      {v.isMajor && (
        <>
          <label className="block"><span className="text-zinc-400">사건 제목</span>
            <input className={inputCls + " mt-0.5"} value={v.eventTitle} maxLength={100} onChange={(e) => set("eventTitle", e.target.value)} /></label>
          <label className="block"><span className="text-zinc-400">사건 요약</span>
            <textarea className={inputCls + " mt-0.5"} rows={2} value={v.eventDesc} maxLength={400} onChange={(e) => set("eventDesc", e.target.value)} /></label>
        </>
      )}
      <div className="flex gap-2">
        <Btn onClick={() => onSave(v)} disabled={busy} className="flex-1 py-1.5 text-xs">{busy ? "저장 중…" : "저장"}</Btn>
        <Btn variant="ghost" onClick={onCancel} className="py-1.5 text-xs">취소</Btn>
      </div>
    </div>
  );
}

export default function MemoryPanel({ mode, conversationId, memories, setMemories, extracting, auto, onAuto, onRegenerate, show }: {
  mode: "memory" | "timeline";
  conversationId: string;
  memories: Memory[];
  setMemories: (fn: (prev: Memory[]) => Memory[]) => void;
  extracting: boolean;
  auto: boolean;
  onAuto: (v: boolean) => void;
  onRegenerate: () => void;
  show: (msg: string, kind?: "ok" | "err") => void;
}) {
  const [editing, setEditing] = useState<string | null>(null); // 기억 id 또는 "new"
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const regenerateDescriptionId = useId();
  const sorted = [...memories].sort((a, b) => a.turn - b.turn);
  const events = sorted.filter((m) => m.isMajor);
  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const firstItem = (currentPage - 1) * PAGE_SIZE;

  // Deletion or regeneration can remove the last page.
  if (currentPage !== page) {
    setPage(currentPage);
    setExpandedId(null);
  }

  function changePage(nextPage: number) {
    setPage(nextPage);
    setExpandedId(null);
    setEditing((current) => current === "new" ? current : null);
  }

  async function add(d: Draft) {
    setBusy(true);
    try {
      const r = await api<{ memory: Memory }>(`/api/conversations/${conversationId}/memories`, "POST", d);
      setMemories((p) => [...p, r.memory]);
      setEditing(null);
      show("기억을 추가했습니다.");
    } catch (e) { show((e as Error).message, "err"); }
    finally { setBusy(false); }
  }
  async function update(id: string, d: Draft) {
    setBusy(true);
    try {
      const r = await api<{ memory: Memory }>(`/api/memories/${id}`, "PUT", d);
      setMemories((p) => p.map((m) => (m.id === id ? r.memory : m)));
      setEditing(null);
      show("기억을 수정했습니다. 다음 응답부터 반영됩니다.");
    } catch (e) { show((e as Error).message, "err"); }
    finally { setBusy(false); }
  }
  async function remove(id: string) {
    if (!confirm("이 기억을 삭제할까요? 삭제하면 AI도 이 내용을 더 이상 기억하지 않습니다.")) return;
    try {
      await api(`/api/memories/${id}`, "DELETE");
      setMemories((p) => p.filter((m) => m.id !== id));
      setExpandedId((current) => current === id ? null : current);
      show("삭제했습니다.");
    } catch (e) { show((e as Error).message, "err"); }
  }

  const actions = (m: Memory) => (
    <span className="flex shrink-0 gap-1 text-zinc-400">
      <button type="button" title="수정" aria-label="수정" onClick={() => setEditing(m.id)} className="grid size-6 place-items-center rounded hover:text-brand-accent-hover">✎</button>
      <button type="button" title="삭제" aria-label="삭제" onClick={() => remove(m.id)} className="grid size-6 place-items-center rounded hover:text-rose-400">🗑</button>
    </span>
  );

  if (mode === "timeline") {
    return (
      <div className="space-y-3 p-4">
        <p className="rounded-lg border border-brand-accent/30 bg-zinc-800/20 p-2.5 text-[11px] text-brand-accent/90">
          이야기의 흐름을 바꾼 주요 사건이 시간순으로 쌓입니다. AI가 판단해 자동으로 추가하고, 직접 추가하거나 5W1H 카드에서 &quot;주요 사건&quot;으로 표시해도 됩니다.
        </p>
        {editing === "new" ? (
          <Form initial={blank(true)} busy={busy} onSave={add} onCancel={() => setEditing(null)} />
        ) : (
          <Btn variant="ghost" onClick={() => setEditing("new")} className="w-full py-1.5 text-xs">+ 주요 사건 직접 추가</Btn>
        )}
        {events.length === 0 && <p className="py-4 text-center text-xs text-zinc-500">아직 기록된 주요 사건이 없습니다.</p>}
        <div className="relative ml-3 space-y-3 border-l-2 border-zinc-700/50 pl-4">
          {events.map((m) => (
            <div key={m.id} className="relative">
              <span className="absolute -left-[23px] top-2 h-2.5 w-2.5 rounded-full bg-pink-500 ring-4 ring-zinc-950" />
              {editing === m.id ? (
                <Form initial={toDraft(m)} busy={busy} onSave={(d) => update(m.id, d)} onCancel={() => setEditing(null)} />
              ) : (
                <div className="rounded-lg border border-zinc-700 bg-zinc-900/60 p-2.5 text-xs">
                  <div className="mb-0.5 flex items-start justify-between gap-2">
                    <div className="min-w-0 font-bold text-pink-300 [overflow-wrap:anywhere]">[Turn {m.turn}] {m.eventTitle}</div>
                    {actions(m)}
                  </div>
                  <div className="text-[11px] leading-snug whitespace-pre-wrap text-zinc-300 [overflow-wrap:anywhere]">{m.eventDesc}</div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="@container space-y-3 p-4">
      <div className="rounded-lg border border-brand-accent/30 bg-zinc-800/20 p-2.5 text-xs text-brand-accent">
        <p className="mb-1 font-semibold">🛡 캐릭터가 기억하는 내용이에요</p>
        <p className="text-[11px] text-brand-accent/80">AI는 이 기록을 참고해 대화를 이어가요. 실제 대화와 다르게 적힌 기억은 수정하거나 삭제할 수 있어요.</p>
      </div>

      <label className="flex items-center gap-2 text-xs text-zinc-300">
        <input type="checkbox" checked={auto} onChange={(e) => onAuto(e.target.checked)} /> 대화할 때마다 기억 자동 정리
      </label>
      <div className="flex gap-2">
        <Btn variant="ghost" onClick={() => setEditing("new")} className="flex-1 py-1.5 text-xs">기억 추가</Btn>
        <Btn variant="ghost" onClick={onRegenerate} disabled={extracting} aria-describedby={regenerateDescriptionId} className="flex-1 py-1.5 text-xs">{extracting ? "정리 중…" : "기억 갱신"}</Btn>
      </div>
      <span id={regenerateDescriptionId} hidden>가장 최근 한 차례의 대화만 다시 정리해요.</span>
      {extracting && <p className="animate-pulse text-xs text-brand-accent">5W1H 기억을 정리하는 중…</p>}

      {editing === "new" && <Form initial={blank()} busy={busy} onSave={add} onCancel={() => setEditing(null)} />}
      {sorted.length === 0 && editing !== "new" && <p className="py-4 text-center text-xs text-zinc-500">아직 기억이 없습니다. 대화를 시작하면 턴마다 자동으로 정리됩니다.</p>}

      {sorted.slice(firstItem, firstItem + PAGE_SIZE).map((m) => {
        const expanded = expandedId === m.id;
        const detailsId = `memory-details-${m.id}`;
        return (
          <div key={m.id} className={`rounded-xl border border-zinc-700 ${expanded ? "bg-[color-mix(in_srgb,var(--link)_8%,var(--panel))]" : "bg-zinc-900/80"}`}>
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={detailsId}
              onClick={() => setExpandedId(expanded ? null : m.id)}
              className="flex w-full items-center gap-3 rounded-xl p-3 text-left"
            >
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-[13px]/5 font-semibold text-zinc-100 [overflow-wrap:anywhere]">{memoryTitle(m)}</span>
                <span className="mt-1 block text-[11px] text-zinc-500">{m.turn}번째 대화</span>
              </span>
              <span aria-hidden="true" className={`mr-1 size-2 shrink-0 border-r border-b border-current text-zinc-500 ${expanded ? "rotate-225" : "rotate-45"}`} />
            </button>
            <div id={detailsId} hidden={!expanded} className="space-y-3 px-3 pb-3">
              {editing === m.id ? (
                <Form initial={toDraft(m)} busy={busy} onSave={(d) => update(m.id, d)} onCancel={() => setEditing(null)} />
              ) : (
                <>
                  {(m.eventTitle.trim() || m.eventDesc.trim()) && (
                    <div className="space-y-1 text-xs leading-relaxed whitespace-pre-wrap text-zinc-100 [overflow-wrap:anywhere]">
                      {m.eventTitle.trim() && <p className="font-semibold">{m.eventTitle}</p>}
                      {m.eventDesc.trim() && <p>{m.eventDesc}</p>}
                    </div>
                  )}
                  <dl className="grid grid-cols-1 gap-x-4 gap-y-2 text-xs leading-relaxed @md:grid-cols-2">
                    {MEM_FIELDS.map(([k, label]) => (
                      <div key={k} className="grid grid-cols-[3em_minmax(0,1fr)] items-baseline gap-x-2">
                        <dt className="text-zinc-500">{label}</dt>
                        <dd className="whitespace-pre-wrap text-zinc-100 [overflow-wrap:anywhere]">{m[k] || "-"}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="flex items-center justify-end gap-2 text-xs">
                    {m.isMajor && <span className="mr-auto text-zinc-500">★ 주요 사건</span>}
                    {actions(m)}
                  </div>
                </>
              )}
            </div>
          </div>
        );
      })}
      {pageCount > 1 && (
        <nav aria-label="기억 목록 페이지" className="flex items-center justify-between gap-2">
          <Btn variant="ghost" disabled={currentPage === 1} onClick={() => changePage(currentPage - 1)} className="px-3 py-1.5 text-xs">이전</Btn>
          <span aria-live="polite" className="text-xs text-zinc-500">{currentPage} / {pageCount} 페이지</span>
          <Btn variant="ghost" disabled={currentPage === pageCount} onClick={() => changePage(currentPage + 1)} className="px-3 py-1.5 text-xs">다음</Btn>
        </nav>
      )}
    </div>
  );
}
