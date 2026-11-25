// 서버(Route Handler, Server Component)에서 Supabase Auth를 쓰기 위한 클라이언트.
// 로그인 세션은 쿠키에 저장되며, 이 함수가 요청의 쿠키를 읽고/쓴다.
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createSupabaseServerClient() {
  const cookieStore = await cookies(); // Next.js 15+ 에서는 cookies()가 비동기

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Server Component에서는 쿠키를 쓸 수 없다. 세션 갱신은 이후 만들 proxy.ts가 맡는다.
          }
        },
      },
    }
  );
}