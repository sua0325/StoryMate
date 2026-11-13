"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { Btn, Field, TextInput } from "./FormBits";
import { useToast } from "./Toast";

export default function SettingsForm({ initialName }: { initialName: string }) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [busy, setBusy] = useState(false);
  const { show, node } = useToast();
  async function save() {
    if (!name.trim()) return show("이름을 입력하세요.", "err");
    setBusy(true);
    try { await api("/api/user", "PUT", { name }); show("저장했습니다."); router.refresh(); }
    catch (e) { show((e as Error).message, "err"); }
    finally { setBusy(false); }
  }
  return (
    <div className="space-y-3">
      <Field label="내 이름 (캐릭터가 나를 부르는 이름)"><TextInput value={name} maxLength={30} onChange={(e) => setName(e.target.value)} /></Field>
      <Btn onClick={save} disabled={busy}>{busy ? "저장 중…" : "저장"}</Btn>
      {node}
    </div>
  );
}
