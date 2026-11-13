import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "StoryMate",
  description: "AI 캐릭터와 이야기를 만들고 대화하는 롤플레이 채팅 플랫폼",
};

const links = [
  { href: "/", label: "홈" },
  { href: "/chat", label: "대화" },
  { href: "/plots", label: "플롯" },
  { href: "/worlds", label: "설정집" },
  { href: "/settings", label: "설정" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="min-h-dvh">
        <header className="sticky top-0 z-40 border-b border-zinc-800 bg-zinc-950/90 backdrop-blur">
          <div className="mx-auto flex h-12 max-w-7xl items-center justify-between px-4">
            <Link href="/" className="text-lg font-bold tracking-tight text-violet-400">StoryMate</Link>
            <Link href="/characters/new" className="rounded-lg bg-violet-600 px-3 py-1.5 text-sm font-medium hover:bg-violet-500">+ 캐릭터 만들기</Link>
          </div>
          <nav className="mx-auto flex h-10 max-w-7xl gap-1 overflow-x-auto px-3 text-sm">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="flex items-center whitespace-nowrap rounded-lg px-3 text-zinc-300 hover:bg-zinc-800 hover:text-white">{l.label}</Link>
            ))}
          </nav>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
