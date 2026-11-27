import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import { RootAppearance } from "@/components/Appearance";
import { appearanceBootstrap } from "@/lib/appearance";
import "./globals.css";

export const metadata: Metadata = {
  title: "StoryMate",
  description: "AI 캐릭터와 이야기를 만들고 대화하는 롤플레이 채팅 플랫폼",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" data-sm-mode="dark" data-sm-chat-theme="burgundy" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: appearanceBootstrap }} />
      </head>
      <body className="min-h-dvh">
        <RootAppearance />
        <SiteHeader />
        <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
