"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import { AppearanceScope } from "@/components/Appearance";
import { Btn, Select } from "@/components/FormBits";
import MemoryPanel from "@/components/MemoryPanel";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/client";
import type { Memory } from "@/lib/memoryTypes";

type Msg = { id: string; role: "user" | "assistant"; content: string; time: string };
type ConvItem = { id: string; title: string; characterName: string; imageUrl: string | null; updated: string };
type Tab = "info" | "memory" | "timeline";

const nowTime = () => new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Seoul" });
const byTurn = (a: Memory, b: Memory) => a.turn - b.turn;

/** 별표로 감싼 지문은 기울임꼴로 표시한다. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/\n+/).filter(Boolean).map((para, i) => (
        <p key={i} className="mt-2 first:mt-0">
          {para.split(/(\*[^*]+\*)/g).map((s, j) =>
            s.length > 2 && s.startsWith("*") && s.endsWith("*")
              ? <em key={j}>{s.slice(1, -1)}</em>
              : <span key={j}>{s}</span>
          )}
        </p>
      ))}
    </>
  );
}

export default function ChatClient({ conversationId, initialTitle, character, plotId, worldId, plots, worlds, conversations, initialMessages, initialMemories }: {
  conversationId: string;
  initialTitle: string;
  character: { id: string; name: string; imageUrl: string | null; tagline: string; genre: string; about: string; canEdit: boolean };
  plotId: string;
  worldId: string;
  plots: { id: string; title: string }[];
  worlds: { id: string; name: string }[];
  conversations: ConvItem[];
  initialMessages: Msg[];
  initialMemories: Memory[];
}) {
  const router = useRouter();
  const [messages, setMessages] = useState<Msg[]>(initialMessages);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState(initialTitle);
  const [editing, setEditing] = useState(false);
  const [panel, setPanel] = useState(false);
  const [tab, setTab] = useState<Tab>("info");
  const [plot, setPlot] = useState(plotId);
  const [world, setWorld] = useState(worldId);
  const [memories, setMemories] = useState<Memory[]>(initialMemories);
  const [extracting, setExtracting] = useState(false);
  const [auto, setAuto] = useState(true);
  const extractionCount = useRef(0);
  const bottomRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDialogElement>(null);
  const panelTriggerRef = useRef<HTMLButtonElement>(null);
  const panelCloseRef = useRef<HTMLButtonElement>(null);
  const { show, node } = useToast();

  useEffect(() => {
    const dialog = panelRef.current;
    if (!dialog) return;

    // Match the xl breakpoint that switches the drawer to a chat column.
    const wide = window.matchMedia("(min-width: 80rem)");
    function syncPanelLayout() {
      if (!dialog) return;
      if (wide.matches) {
        if (dialog.matches(":modal")) dialog.close();
        // Open the inline panel without moving focus away from the chat.
        dialog.setAttribute("open", "");
      } else if (!dialog.matches(":modal")) {
        dialog.removeAttribute("open");
      }
    }
    syncPanelLayout();
    function onLayoutChange() {
      syncPanelLayout();
      setPanel(false);
    }
    wide.addEventListener("change", onLayoutChange);
    return () => wide.removeEventListener("change", onLayoutChange);
  }, []);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try { setAuto(localStorage.getItem("sm_v2_auto_memory") !== "off"); } catch { /* 저장소 사용 불가 */ }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function changeAuto(v: boolean) {
    setAuto(v);
    try { localStorage.setItem("sm_v2_auto_memory", v ? "on" : "off"); } catch { /* noop */ }
  }

  function openPanel() {
    const dialog = panelRef.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    setPanel(true);
    panelCloseRef.current?.focus({ preventScroll: true });
  }

  function closePanel() {
    panelRef.current?.close();
    setPanel(false);
    panelTriggerRef.current?.focus({ preventScroll: true });
  }

  async function extract(force: boolean, messageId?: string) {
    extractionCount.current++;
    setExtracting(true);
    try {
      const r = await api<{ memory: Memory | null; removedId: string | null }>(`/api/conversations/${conversationId}/memories/extract`, "POST", { force, messageId });
      setMemories((prev) => {
        const next = prev.filter((m) => m.id !== r.removedId && m.id !== r.memory?.id);
        if (r.memory) next.push(r.memory);
        return next.sort(byTurn);
      });
      if (!r.memory && force) show("새로 저장할 기억이 없습니다.", "err");
    } catch (e) {
      show(`기억 정리에 실패했습니다: ${(e as Error).message}`, "err");
    } finally {
      if (--extractionCount.current === 0) setExtracting(false);
    }
  }

  async function send() {
    const content = input.trim();
    if (!content || busy) return;
    setBusy(true); setError(null); setInput("");
    const stamp = Date.now();
    const aiId = `a-${stamp}`;
    setMessages((m) => [...m, { id: `u-${stamp}`, role: "user", content, time: nowTime() }, { id: aiId, role: "assistant", content: "", time: nowTime() }]);
    let responseId: string | undefined;
    let got = false;
    let failed = false;
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ conversationId, content }) });
      if (!res.ok || !res.body) throw new Error((await res.text()) || "요청에 실패했습니다.");
      responseId = res.headers.get("x-storymate-response-id") ?? undefined;
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        const err = acc.match(/\[\[ERROR:([\s\S]*?)\]\]/);
        const text = acc.replace(/\n?\[\[ERROR:[\s\S]*?\]\]/, "");
        if (text) got = true;
        setMessages((m) => m.map((x) => (x.id === aiId ? { ...x, content: text } : x)));
        if (err) { setError(err[1]); failed = true; }
      }
      if (title === "새 대화") setTitle(content.replace(/\s+/g, " ").slice(0, 24));
      router.refresh();
    } catch (e) {
      failed = true;
      setError(e instanceof Error ? e.message : "네트워크 오류가 발생했습니다.");
    } finally {
      if (!got) setMessages((m) => m.filter((x) => x.id !== aiId));
      setBusy(false);
    }
    // 응답이 끝나면 이번 턴의 장기 기억을 압축 (화면은 계속 사용할 수 있음)
    if (got && !failed && auto) void extract(false, responseId);
  }

  async function saveTitle(next: string) {
    setEditing(false);
    const t = next.trim();
    if (!t || t === title) return;
    try { await api(`/api/conversations/${conversationId}`, "PATCH", { title: t }); setTitle(t); show("제목을 수정했습니다."); router.refresh(); }
    catch (e) { show((e as Error).message, "err"); }
  }

  async function connect(kind: "plot" | "world", val: string) {
    try {
      await api(`/api/conversations/${conversationId}`, "PATCH", kind === "plot" ? { plotId: val || null } : { worldId: val || null });
      if (kind === "plot") setPlot(val); else setWorld(val);
      show("연결을 바꿨습니다. 다음 응답부터 반영됩니다.");
    } catch (e) { show((e as Error).message, "err"); }
  }

  async function newChat() {
    try {
      const r = await api<{ id: string }>("/api/conversations", "POST", { characterId: character.id, plotId: plot || null, worldId: world || null });
      router.push(`/chat/${r.id}`);
    } catch (e) { show((e as Error).message, "err"); }
  }

  async function remove() {
    if (!confirm("이 대화를 삭제할까요? 기억과 타임라인도 함께 삭제되며 되돌릴 수 없습니다.")) return;
    try { await api(`/api/conversations/${conversationId}`, "DELETE"); router.push("/chat"); router.refresh(); }
    catch (e) { show((e as Error).message, "err"); }
  }

  const lastEmptyAi = busy && messages[messages.length - 1]?.content === "";
  const tabBtn = (t: Tab, label: string) => (
    <button type="button" onClick={() => setTab(t)}
      className={`flex-1 border-b-2 py-3 text-xs font-semibold transition ${tab === t ? "border-brand-active text-brand-accent" : "border-transparent text-zinc-400 hover:text-zinc-200"}`}>{label}</button>
  );

  return (
    <AppearanceScope className="relative -mx-4 -my-6 flex h-[calc(100dvh-4rem)] overflow-hidden">
      {/* 왼쪽: 대화 목록 */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-zinc-700 chat-side-panel lg:flex">
        <div className="flex items-center justify-between border-b border-zinc-700 px-4 py-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">대화 목록</span>
          <button type="button" onClick={newChat} className="rounded-md bg-brand-fill px-2 py-1 text-xs text-white hover:bg-brand-hover">+ 새 대화</button>
        </div>
        <div className="flex-1 space-y-1 overflow-y-auto p-2">
          {conversations.map((c) => (
            <Link key={c.id} href={`/chat/${c.id}`}
              className={`flex items-center gap-3 rounded-xl border p-2 transition ${c.id === conversationId ? "border-brand-active bg-brand-accent/10" : "border-transparent hover:bg-zinc-900"}`}>
              <Avatar name={c.characterName} imageUrl={c.imageUrl} size={36} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-zinc-100">{c.title}</div>
                <div className="flex justify-between gap-2 text-[11px] text-zinc-500">
                  <span className="truncate">{c.characterName}</span><span className="shrink-0">{c.updated}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </aside>

      {/* 가운데: 채팅 */}
      <section className="conversation-surface flex min-w-0 flex-1 flex-col">
        <div className="flex h-16 shrink-0 items-center gap-3 border-b border-zinc-700 chat-chrome px-4">
          <Link href="/chat" className="text-zinc-400 hover:text-zinc-100 lg:hidden" aria-label="대화 목록">←</Link>
          <Link href={`/characters/${character.id}`}><Avatar name={character.name} imageUrl={character.imageUrl} size={40} /></Link>
          <div className="min-w-0 flex-1">
            {editing ? (
              <input autoFocus defaultValue={title} maxLength={60} onBlur={(e) => saveTitle(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); if (e.key === "Escape") setEditing(false); }}
                className="w-full rounded border border-zinc-600 bg-zinc-900 px-2 py-1 text-sm" />
            ) : (
              <button type="button" onClick={() => setEditing(true)} className="block max-w-full truncate text-left text-sm font-semibold hover:text-brand-accent-hover" title="제목 수정">{title} ✎</button>
            )}
            <div className="flex items-center gap-1.5 text-xs text-zinc-400"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />{character.name}</div>
          </div>
          <button ref={panelTriggerRef} type="button" onClick={openPanel} aria-haspopup="dialog" aria-controls="chat-info-panel" aria-expanded={panel} className="rounded-lg border border-zinc-700 px-3 py-1.5 text-sm text-zinc-300 hover:bg-zinc-800 xl:hidden">정보·기억</button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-4 sm:px-5">
          {messages.map((m, index) => {
            const user = m.role === "user";
            const endsRun = messages[index + 1]?.role !== m.role;
            return (
              <div key={m.id} className={`chat-message flex items-start gap-3 ${user ? "flex-row-reverse" : ""}`}>
                {!user && <div className="mt-1 shrink-0"><Avatar name={character.name} imageUrl={character.imageUrl} size={36} /></div>}
                <div data-bubble-tail={endsRun ? "" : undefined} className={`max-w-[85%] text-sm leading-relaxed sm:max-w-[75%] ${user ? "bubble-own" : "bubble-other"}`}>
                  {m.content ? <Rich text={m.content} /> : <span className="animate-pulse text-zinc-400">…</span>}
                  <div className="message-time text-right text-[10px]">{m.time}</div>
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        {lastEmptyAi && <div className="border-t border-zinc-700/30 bg-zinc-800/20 px-4 py-1.5 text-xs text-brand-accent">{character.name}이(가) 답장을 쓰는 중…</div>}
        {!lastEmptyAi && extracting && <div className="border-t border-zinc-700/30 bg-zinc-800/20 px-4 py-1.5 text-xs text-brand-accent">🧠 장기 기억과 타임라인을 정리하는 중…</div>}
        {error && <p className="border-t border-red-900/40 bg-red-950/30 px-4 py-2 text-sm text-red-300">⚠ {error}</p>}

        <div className="shrink-0 border-t border-zinc-700 chat-chrome p-3">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
              rows={2}
              maxLength={4000}
              placeholder="메시지를 입력하세요  (*행동이나 상황은 별표로 감싸세요*)"
              className="max-h-32 w-full min-w-0 resize-none rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm placeholder:text-zinc-500 focus:border-brand-accent focus:outline-none"
            />
            <button type="button" onClick={send} disabled={busy || !input.trim()}
              className="send-button whitespace-nowrap rounded-xl border border-transparent px-5 text-sm font-medium">{busy ? "…" : "전송"}</button>
          </div>
          <p className="mt-1.5 px-1 text-[11px] text-zinc-500">Enter 전송 · Shift+Enter 줄바꿈</p>
        </div>
      </section>

      {/* 오른쪽: 캐릭터 정보 / 장기 기억 / 타임라인 */}
      <dialog
        ref={panelRef}
        id="chat-info-panel"
        aria-label="정보·기억"
        onCancel={(event) => { event.preventDefault(); closePanel(); }}
        className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-80 max-w-[calc(100%_-_1rem)] shrink-0 flex-col overflow-hidden border-l border-zinc-700 chat-side-panel text-inherit open:flex backdrop:bg-black/40 xl:static xl:h-full"
      >
        <div className="flex shrink-0 items-center border-b border-zinc-700 chat-chrome">
          {tabBtn("info", "캐릭터")}
          {tabBtn("memory", "기억 노트")}
          {tabBtn("timeline", "타임라인")}
          <button ref={panelCloseRef} type="button" onClick={closePanel} className="self-stretch px-3 text-zinc-500 hover:text-zinc-100 xl:hidden" aria-label="정보·기억 닫기">✕</button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {tab === "info" ? (
            <div className="space-y-4 p-4">
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-zinc-700 bg-[color-mix(in_srgb,var(--panel),var(--raised)_55%)] p-4 text-center">
                <Avatar name={character.name} imageUrl={character.imageUrl} size={88} />
                <div className="text-lg font-bold">{character.name}</div>
                <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs">{character.genre}</span>
                <div className="w-full break-keep text-sm text-brand-accent [overflow-wrap:anywhere]">{character.tagline}</div>
                {character.about && <p className="line-clamp-4 text-xs text-zinc-400">{character.about}</p>}
                <div className="mt-1 flex flex-wrap justify-center gap-2 text-xs font-medium">
                  <Link href={`/characters/${character.id}`} className="inline-flex min-h-11 items-center justify-center gap-1 rounded-lg bg-zinc-800 px-3 text-zinc-100 hover:bg-zinc-900">
                    프로필 보기 <span aria-hidden="true" className="text-sm">›</span>
                  </Link>
                  {character.canEdit && (
                    <Link href={`/characters/${character.id}/edit`} className="inline-flex min-h-11 items-center justify-center gap-1 rounded-lg border border-zinc-700 px-3 text-zinc-100 hover:bg-zinc-800">
                      <span aria-hidden="true" className="text-sm">✎</span> 설정 수정
                    </Link>
                  )}
                </div>
              </div>

              <div className="space-y-2 rounded-2xl border border-zinc-700 bg-zinc-900/60 p-4">
                <div className="text-sm font-semibold">이 대화에 반영할 설정</div>
                <Select value={plot} onChange={(e) => connect("plot", e.target.value)}>
                  <option value="">플롯 연결 없음</option>
                  {plots.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                </Select>
                <Select value={world} onChange={(e) => connect("world", e.target.value)}>
                  <option value="">설정집 연결 없음</option>
                  {worlds.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                </Select>
              </div>

              <div className="flex gap-2">
                <Btn variant="ghost" onClick={newChat} className="flex-1">새 대화</Btn>
                <Btn variant="danger" onClick={remove}>삭제</Btn>
              </div>
            </div>
          ) : (
            <MemoryPanel
              key={conversationId}
              mode={tab === "memory" ? "memory" : "timeline"}
              conversationId={conversationId}
              memories={memories}
              setMemories={(fn) => setMemories((p) => fn(p).sort(byTurn))}
              extracting={extracting}
              auto={auto}
              onAuto={changeAuto}
              onRegenerate={() => extract(true)}
              show={show}
            />
          )}
        </div>
        {panel && node}
      </dialog>
      {!panel && node}
    </AppearanceScope>
  );
}
