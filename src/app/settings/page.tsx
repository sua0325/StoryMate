import { getUser } from "@/lib/auth";
import { llmConfigured } from "@/lib/llm";
import SettingsForm from "@/components/SettingsForm";
import { localDevelopmentAuth } from "@/lib/authConfig";
import LogoutButton from "@/components/LogoutButton";
import { AppearanceOptions, AppearanceScope } from "@/components/Appearance";

export const dynamic = "force-dynamic";

export default async function Settings() {
  const user = await getUser();
  const ok = llmConfigured();
  return (
    <AppearanceScope className="mx-auto max-w-xl space-y-5">
      <h1 className="text-xl font-bold">설정</h1>
      <section className="rounded-2xl border border-zinc-700 bg-zinc-900/50 p-4"><SettingsForm initialName={user.name ?? "사용자"} /></section>
      <AppearanceOptions />
      <section className="space-y-1 rounded-2xl border border-zinc-700 bg-zinc-900/50 p-4 text-sm">
        <h2 className="font-semibold">AI 연결 상태</h2>
        <p className={ok ? "text-emerald-400" : "text-red-400"}>{ok ? "LLM API 키가 설정되어 있습니다." : "LLM_API_KEY가 없습니다. .env에 설정하고 서버를 다시 시작하세요."}</p>
        <p className="text-zinc-500">제공업체: {process.env.LLM_PROVIDER ?? "anthropic"} · 모델: {process.env.LLM_MODEL || "(기본값)"}</p>
      </section>
      {!localDevelopmentAuth() && (
        <div className="flex justify-end border-t border-zinc-800 pt-4">
          <LogoutButton />
        </div>
      )}
    </AppearanceScope>
  );
}
