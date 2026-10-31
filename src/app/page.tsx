
export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#101019] text-white">
      <h1 className="mb-4 text-5xl font-bold">
        Storymate
      </h1>

      <p className="text-lg text-zinc-400">
        AI 캐릭터 채팅 서비스
      </p>

      <div className="mt-8 rounded-xl bg-violet-600 px-6 py-3">
        캐릭터와 새로운 이야기를 시작해 보세요
      </div>
    </main>
  );
}
