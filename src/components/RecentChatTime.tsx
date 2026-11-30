"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { formatRelativeTime } from "@/lib/relativeTime";

const ClockContext = createContext<number | null>(null);
const exactOptions = {
  year: "numeric", month: "long", day: "numeric",
  hour: "numeric", minute: "2-digit", second: "2-digit", timeZoneName: "short",
} satisfies Intl.DateTimeFormatOptions;
const localExactTime = new Intl.DateTimeFormat("ko-KR", exactOptions);
const seoulExactTime = new Intl.DateTimeFormat("ko-KR", { ...exactOptions, timeZone: "Asia/Seoul" });
const seoulShortTime = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "short", timeStyle: "short" });

export function RecentChatList({ children }: { children: ReactNode }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    function tick() { setNow(Date.now()); }
    const initialTick = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 5_000);
    window.addEventListener("focus", tick);
    return () => {
      window.clearTimeout(initialTick);
      window.clearInterval(timer);
      window.removeEventListener("focus", tick);
    };
  }, []);

  return (
    <ClockContext.Provider value={now}>
      <ul aria-label="최근 대화" className="recent-chat-list overflow-hidden rounded-xl border border-zinc-700">{children}</ul>
    </ClockContext.Provider>
  );
}

export function RecentChatTime({ dateTime }: { dateTime: string }) {
  const now = useContext(ClockContext);
  const date = new Date(dateTime);
  const exact = (now === null ? seoulExactTime : localExactTime).format(date);

  return (
    <time dateTime={dateTime} title={exact} className="shrink-0 whitespace-nowrap text-right text-[11px] text-brand-accent">
      {now === null ? seoulShortTime.format(date) : formatRelativeTime(date, new Date(now))}
      <span className="sr-only"> ({exact})</span>
    </time>
  );
}
