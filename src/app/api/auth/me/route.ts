// 현재 로그인 사용자 확인: 쿠키의 세션을 Supabase에 검증받고, 우리 DB User 정보를 돌려준다.
import { NextResponse } from "next/server";
import { guard, fail } from "@/lib/api";
import { ensureAppUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const GET = () =>
  guard(async () => {
    const supabase = await createSupabaseServerClient();
    // getUser()는 Supabase 서버에 토큰을 검증받는다(쿠키를 조작해도 통과하지 못함)
    const { data } = await supabase.auth.getUser();
    if (!data.user) return fail("로그인이 필요합니다.", 401, "UNAUTHENTICATED");
    const user = await ensureAppUser(data.user);
    return NextResponse.json({ user });
  });
  