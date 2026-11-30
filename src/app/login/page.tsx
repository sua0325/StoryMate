"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";

const inputCls =
  "w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-zinc-100 outline-none transition placeholder:text-zinc-600 focus:border-brand-accent focus:ring-2 focus:ring-brand-accent/20";

/** ?next= 값이 우리 사이트 내부 경로일 때만 사용(외부 사이트로 보내는 공격 방지) */
function safeNext() {
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next?.startsWith("/")) return "/";
  const target = new URL(next, window.location.origin);
  if (target.origin !== window.location.origin || target.pathname.startsWith("//")) return "/";
  return target.pathname + target.search + target.hash;
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await api("/api/auth/login", "POST", { email, password });
      router.replace(safeNext());
      router.refresh(); // 서버 화면을 로그인 사용자 기준으로 다시 그림
    } catch (e) {
      setMessage((e as Error).message); // 서버가 보낸 한국어 오류 문구
      setBusy(false);
    }
  }

  return (
    <div className="auth-page mx-auto flex min-h-[calc(100dvh-3rem)] max-w-md items-center px-4 py-12">
      <section className="w-full rounded-3xl border border-zinc-700 bg-zinc-900/80 p-7 shadow-2xl shadow-brand-shadow/20 sm:p-9">
        <Link href="/" className="text-sm font-semibold tracking-wide text-brand-wordmark">STORYMATE</Link>
        <h1 className="sr-only">로그인</h1>
        <p className="mt-2 text-sm text-zinc-400">로그인하고 나만의 이야기를 이어가세요.</p>
        <form className="mt-8 space-y-5" onSubmit={onSubmit}>
          <label className="block space-y-2 text-sm font-medium">
            이메일
            <input type="email" name="email" required autoComplete="email" placeholder="name@example.com"
              value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
          </label>
          <label className="block space-y-2 text-sm font-medium">
            비밀번호
            <input type="password" name="password" required autoComplete="current-password" placeholder="비밀번호를 입력하세요"
              value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
          </label>
          <button type="submit" disabled={busy}
            className="w-full rounded-xl bg-brand-fill px-4 text-white py-3 font-semibold transition hover:bg-brand-hover focus:outline-none focus:ring-2 focus:ring-brand-accent focus:ring-offset-2 focus:ring-offset-zinc-900 disabled:cursor-not-allowed disabled:opacity-60">
            {busy ? "로그인 중…" : "로그인"}
          </button>
          {message && (
            <p role="alert" className="rounded-xl border border-amber-800/70 bg-amber-950/40 px-4 py-3 text-sm text-amber-200">{message}</p>
          )}
        </form>
        <p className="mt-6 text-center text-sm text-zinc-400">
          아직 계정이 없으신가요?{" "}
          <Link href="/signup" className="font-medium text-brand-accent hover:text-brand-accent-hover">회원가입</Link>
        </p>
      </section>
    </div>
  );
}
