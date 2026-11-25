"use client";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { api } from "@/lib/client";
import { useToast } from "./Toast";

export default function DeleteButton({
  url, confirmText, label = "삭제", className = "", icon,
}: {
  url: string;
  confirmText: string;
  label?: string;
  className?: string;
  icon?: ReactNode;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const { show, node } = useToast();
  async function del() {
    if (!confirm(confirmText)) return;
    setBusy(true);
    try {
      await api(url, "DELETE");
      show("삭제했습니다.");
      router.refresh();
    } catch (e) {
      show((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button type="button" onClick={del} disabled={busy} aria-label={icon ? label : undefined} className={`rounded-lg px-2 py-1 text-xs text-zinc-500 hover:bg-red-950 hover:text-red-400 disabled:opacity-50 ${className}`}>{icon ?? label}</button>
      {node}
    </>
  );
}
