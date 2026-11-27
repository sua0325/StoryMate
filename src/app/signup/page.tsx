"use client";

import Link from "next/link";
import { useState } from "react";

export default function SignupPage() {
  const [message, setMessage] = useState("");
  return (
    <main className="auth-page mx-auto flex min-h-[calc(100dvh-3rem)] max-w-md items-center px-4 py-12">
      <section className="w-full rounded-3xl border border-zinc-700 bg-zinc-900/80 p-7 shadow-2xl shadow-brand-shadow/20 sm:p-9">
        <Link
          href="/"
          className="text-sm font-semibold tracking-wide text-brand-wordmark"
        >
          STORYMATE
        </Link>
        <h1 className="mt-6 text-3xl font-bold">이야기를 시작해요</h1>
        <p className="mt-2 text-sm text-zinc-400">
          계정을 만들고 나만의 세계를 펼쳐보세요.
        </p>
        <form
          className="mt-8 space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            setMessage("현재 회원가입 기능은 연결되어 있지 않습니다.");
          }}
        >
          <label className="block space-y-2 text-sm font-medium">
            이름
            <input
              type="text"
              required
              autoComplete="name"
              placeholder="어떻게 불러드릴까요?"
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-zinc-100 outline-none transition placeholder:text-zinc-600 focus:border-brand-accent focus:ring-2 focus:ring-brand-accent/20"
            />
          </label>
          <label className="block space-y-2 text-sm font-medium">
            이메일
            <input
              type="email"
              required
              autoComplete="email"
              placeholder="name@example.com"
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-zinc-100 outline-none transition placeholder:text-zinc-600 focus:border-brand-accent focus:ring-2 focus:ring-brand-accent/20"
            />
          </label>
          <label className="block space-y-2 text-sm font-medium">
            비밀번호
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="8자 이상 입력하세요"
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-zinc-100 outline-none transition placeholder:text-zinc-600 focus:border-brand-accent focus:ring-2 focus:ring-brand-accent/20"
            />
          </label>
          <button className="w-full rounded-xl bg-brand-fill text-white px-4 py-3 font-semibold transition hover:bg-brand-hover focus:outline-none focus:ring-2 focus:ring-brand-accent focus:ring-offset-2 focus:ring-offset-zinc-900">
            계정 만들기
          </button>
          {message && (
            <p
              role="status"
              className="rounded-xl border border-amber-800/70 bg-amber-950/40 px-4 py-3 text-sm text-amber-200"
            >
              {message}
            </p>
          )}
        </form>
        <p className="mt-6 text-center text-sm text-zinc-400">
          이미 계정이 있으신가요?{" "}
          <Link
            href="/login"
            className="font-medium text-brand-accent hover:text-brand-accent-hover"
          >
            로그인
          </Link>
        </p>
      </section>
    </main>
  );
}
