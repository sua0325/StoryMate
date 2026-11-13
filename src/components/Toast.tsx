"use client";
import { useRef, useState } from "react";

export function useToast() {
  const [t, setT] = useState<{ msg: string; err: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = (msg: string, kind: "ok" | "err" = "ok") => {
    setT({ msg, err: kind === "err" });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setT(null), 4500);
  };
  const node = t ? (
    <div role="status" className={`fixed bottom-4 left-1/2 z-50 w-[92%] max-w-md -translate-x-1/2 rounded-xl px-4 py-3 text-sm shadow-lg ${t.err ? "bg-red-900 text-red-100" : "bg-emerald-800 text-emerald-50"}`}>
      {t.msg}
    </div>
  ) : null;
  return { show, node };
}
