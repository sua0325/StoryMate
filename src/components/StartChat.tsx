"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { Btn, Field, Select } from "./FormBits";
import { useToast } from "./Toast";

export default function StartChat({ characterId, plots, worlds, defaultWorldId }: {
  characterId: string;
  plots: { id: string; title: string; linked: boolean }[];
  worlds: { id: string; name: string }[];
  defaultWorldId: string | null;
}) {
  const router = useRouter();
  const [plotId, setPlotId] = useState("");
  const [worldId, setWorldId] = useState(defaultWorldId ?? "");
  const [busy, setBusy] = useState(false);
  const { show, node } = useToast();

  async function start() {
    setBusy(true);
    try {
      const r = await api<{ id: string }>("/api/conversations", "POST", { characterId, plotId: plotId || null, worldId: worldId || null });
      router.push(`/chat/${r.id}`);
    } catch (e) {
      show((e as Error).message, "err");
      setBusy(false);
    }
  }
  return (
    <div className="space-y-3 rounded-2xl border border-zinc-700 bg-zinc-900/60 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="연결할 플롯 (선택)">
          <Select value={plotId} onChange={(e) => setPlotId(e.target.value)}>
            <option value="">플롯 없이 자유 대화</option>
            {plots.map((p) => <option key={p.id} value={p.id}>{p.linked ? "★ " : ""}{p.title}</option>)}
          </Select>
        </Field>
        <Field label="연결할 설정집 (선택)">
          <Select value={worldId} onChange={(e) => setWorldId(e.target.value)}>
            <option value="">설정집 없음</option>
            {worlds.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </Select>
        </Field>
      </div>
      <Btn onClick={start} disabled={busy} className="w-full py-3 text-base">{busy ? "대화방 만드는 중…" : "💬 대화 시작하기"}</Btn>
      {node}
    </div>
  );
}
