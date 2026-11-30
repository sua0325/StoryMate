"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "홈" },
  { href: "/chat", label: "대화" },
  { href: "/plots", label: "플롯" },
  { href: "/worlds", label: "설정집" },
  { href: "/settings", label: "설정" },
];

export default function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-700 bg-zinc-950/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:gap-6">
        <Link href="/" className="shrink-0 text-xl font-bold tracking-tight text-brand-wordmark sm:text-2xl">StoryMate</Link>
        <nav aria-label="주 메뉴" className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto text-sm sm:text-base">
          {links.map((link) => {
            const active = link.href === "/" ? pathname === "/" : pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`flex shrink-0 items-center whitespace-nowrap rounded-lg px-2.5 py-2 transition sm:px-3 ${active ? "bg-zinc-800 font-semibold text-brand-wordmark" : "text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100"}`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
